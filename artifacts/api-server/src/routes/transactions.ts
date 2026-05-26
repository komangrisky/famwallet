import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { transactionsTable, categoriesTable, usersTable } from "@workspace/db/schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { clerkAuth, requireAuth } from "../middlewares/auth";
import {
  CreateTransactionBody,
  UpdateTransactionBody,
  ListTransactionsQueryParams,
  ParseTransactionTextBody,
  ParseReceiptBody,
} from "@workspace/api-zod";
import { geminiClient } from "../lib/gemini";
import { parseTransactionText } from "../lib/fallbackParser";

const router: IRouter = Router();

router.use(clerkAuth, requireAuth);

function buildTxWhere(userId: number, params: { month?: number; year?: number; categoryId?: number | null; type?: string }) {
  const now = new Date();
  const month = params.month ?? now.getMonth() + 1;
  const year = params.year ?? now.getFullYear();

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;

  const conditions = [
    eq(transactionsTable.userId, userId),
    gte(transactionsTable.transactionDate, startDate),
    lte(transactionsTable.transactionDate, endDate),
  ];

  if (params.categoryId != null) {
    conditions.push(eq(transactionsTable.categoryId, params.categoryId));
  }
  if (params.type === "income" || params.type === "expense") {
    conditions.push(eq(transactionsTable.type, params.type));
  }

  return and(...conditions);
}

async function enrichTransactions(rows: (typeof transactionsTable.$inferSelect)[]) {
  if (rows.length === 0) return [];

  const catIds = [...new Set(rows.map((r) => r.categoryId))];
  const userIds = [...new Set(rows.map((r) => r.userId))];

  const [cats, users] = await Promise.all([
    db.select().from(categoriesTable).where(
      catIds.length === 1 ? eq(categoriesTable.id, catIds[0]!) : undefined
    ),
    db.select().from(usersTable).where(
      userIds.length === 1 ? eq(usersTable.id, userIds[0]!) : undefined
    ),
  ]);

  const catMap = new Map(cats.map((c) => [c.id, c]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  return rows.map((tx) => {
    const cat = catMap.get(tx.categoryId);
    const user = userMap.get(tx.userId);
    return {
      id: tx.id,
      userId: tx.userId,
      userName: user?.name ?? "Unknown",
      categoryId: tx.categoryId,
      categoryName: cat?.name ?? "Unknown",
      categoryIcon: cat?.icon ?? "circle",
      categoryColor: cat?.color ?? "#888888",
      type: tx.type as "income" | "expense",
      amount: Number(tx.amount),
      note: tx.note,
      merchant: tx.merchant,
      transactionDate: new Date(tx.transactionDate),
      createdAt: tx.createdAt,
    };
  });
}

router.get("/transactions", async (req, res) => {
  const parsed = ListTransactionsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const user = req.dbUser!;
  const where = buildTxWhere(user.id, parsed.data);
  let query = db.select().from(transactionsTable).where(where).orderBy(desc(transactionsTable.transactionDate));

  if (parsed.data.limit) {
    query = query.limit(parsed.data.limit) as typeof query;
  }

  const rows = await query;
  const enriched = await enrichTransactions(rows);
  res.json(enriched);
});

router.post("/transactions", async (req, res) => {
  const parsed = CreateTransactionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const user = req.dbUser!;
  const { categoryId, type, amount, note, merchant, transactionDate } = parsed.data;

  const txDate = typeof transactionDate === "string"
    ? transactionDate
    : (transactionDate as Date).toISOString().split("T")[0];

  const inserted = await db
    .insert(transactionsTable)
    .values({ userId: user.id, categoryId, type, amount: String(amount), note, merchant, transactionDate: txDate! })
    .returning();

  const enriched = await enrichTransactions([inserted[0]!]);
  res.status(201).json(enriched[0]);
});

router.get("/transactions/:id", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;

  const rows = await db
    .select()
    .from(transactionsTable)
    .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, user.id)))
    .limit(1);

  if (!rows[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const enriched = await enrichTransactions([rows[0]]);
  res.json(enriched[0]);
});

router.put("/transactions/:id", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;

  const parsed = UpdateTransactionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const existing = await db
    .select()
    .from(transactionsTable)
    .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, user.id)))
    .limit(1);

  if (!existing[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.categoryId !== undefined) updateData.categoryId = parsed.data.categoryId;
  if (parsed.data.type !== undefined) updateData.type = parsed.data.type;
  if (parsed.data.amount !== undefined) updateData.amount = String(parsed.data.amount);
  if (parsed.data.note !== undefined) updateData.note = parsed.data.note;
  if (parsed.data.merchant !== undefined) updateData.merchant = parsed.data.merchant;
  if (parsed.data.transactionDate !== undefined) {
    const d = parsed.data.transactionDate;
    updateData.transactionDate = typeof d === "string" ? d : (d as Date).toISOString().split("T")[0];
  }

  const updated = await db
    .update(transactionsTable)
    .set(updateData)
    .where(eq(transactionsTable.id, id))
    .returning();

  const enriched = await enrichTransactions([updated[0]!]);
  res.json(enriched[0]);
});

router.delete("/transactions/:id", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;

  const existing = await db
    .select()
    .from(transactionsTable)
    .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, user.id)))
    .limit(1);

  if (!existing[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  await db.delete(transactionsTable).where(eq(transactionsTable.id, id));
  res.status(204).send();
});

router.post("/transactions/parse-text", async (req, res) => {
  const parsed = ParseTransactionTextBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const inputText = parsed.data.text;
  let categories: (typeof categoriesTable.$inferSelect)[] = [];

  try {
    categories = await db.select().from(categoriesTable);
  } catch (dbErr) {
    req.log.warn({ err: dbErr }, "Failed to load categories, continuing with empty list");
  }

  try {
    const catList = categories.map((c) => `${c.id}: ${c.name} (${c.type})`).join("\n");
    const today = new Date().toISOString().split("T")[0];

    const prompt = `Kamu adalah asisten keuangan keluarga. Parse teks berikut menjadi daftar transaksi keuangan.

Teks: "${inputText}"

Daftar kategori yang tersedia:
${catList}

Hari ini: ${today}

Kembalikan JSON array dengan format berikut (tidak ada teks lain):
[
  {
    "categoryId": <number atau null jika tidak cocok>,
    "categoryName": "<nama kategori>",
    "type": "income" atau "expense",
    "amount": <angka dalam rupiah>,
    "note": "<deskripsi singkat>",
    "merchant": "<nama toko/penjual jika ada, atau null>",
    "transactionDate": "<YYYY-MM-DD>"
  }
]`;

    const result = await geminiClient.generateContent({
      model: "gemini-2.0-flash-lite",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    const text = result.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
    const jsonMatch = text.match(/\[[\s\S]*/);
    const cleanJson = jsonMatch ? jsonMatch[0].replace(/```json?|```/g, "").trim() : "[]";
    let transactions = [];
    try { transactions = JSON.parse(cleanJson); } catch { transactions = []; }
    req.log.info({ source: "gemini", count: transactions.length }, "parse-text success");
    res.json(transactions);
  } catch (geminiErr) {
    req.log.warn({ err: (geminiErr as Error)?.message }, "Gemini failed, using fallback parser");
    try {
      const transactions = parseTransactionText(inputText, categories);
      req.log.info({ source: "fallback", count: transactions.length }, "parse-text fallback success");
      res.json(transactions);
    } catch (fallbackErr) {
      req.log.error({ err: fallbackErr }, "Fallback parser also failed");
      res.json([]);
    }
  }
});

router.post("/transactions/parse-receipt", async (req, res) => {
  const parsed = ParseReceiptBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const categories = await db.select().from(categoriesTable);
  const catList = categories.map((c) => `${c.id}: ${c.name} (${c.type})`).join("\n");
  const today = new Date().toISOString().split("T")[0];

  const prompt = `Kamu adalah asisten keuangan keluarga. Analisis struk/nota pembelian pada gambar berikut dan buat daftar transaksi.

Daftar kategori yang tersedia:
${catList}

Hari ini: ${today}

Kembalikan JSON array dengan format berikut (tidak ada teks lain):
[
  {
    "categoryId": <number atau null>,
    "categoryName": "<nama kategori>",
    "type": "income" atau "expense",
    "amount": <total dalam rupiah>,
    "note": "<deskripsi singkat>",
    "merchant": "<nama toko jika terlihat>",
    "transactionDate": "<YYYY-MM-DD>"
  }
]`;

  const result = await geminiClient.generateContent({
    model: "gemini-2.0-flash-lite",
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: parsed.data.mimeType,
              data: parsed.data.imageBase64,
            },
          },
        ],
      },
    ],
  });

  const text = result.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
  const jsonMatch = text.match(/\[[\s\S]*/);
  const cleanJson = jsonMatch ? jsonMatch[0].replace(/```json?|```/g, "").trim() : "[]";
  let transactions = [];
  try { transactions = JSON.parse(cleanJson); } catch { transactions = []; }

  res.json(transactions);
});

export default router;
