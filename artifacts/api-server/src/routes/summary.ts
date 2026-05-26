import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { transactionsTable, categoriesTable, usersTable, budgetsTable } from "@workspace/db/schema";
import { eq, and, gte, lte, sum, count, desc } from "drizzle-orm";
import { clerkAuth, requireAuth } from "../middlewares/auth";
import { geminiClient } from "../lib/gemini";

const router: IRouter = Router();

router.use(clerkAuth, requireAuth);

function getDateRange(month: number, year: number) {
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;
  return { startDate, endDate };
}

router.get("/summary/personal", async (req, res) => {
  const now = new Date();
  const month = Number(req.query.month ?? now.getMonth() + 1);
  const year = Number(req.query.year ?? now.getFullYear());
  const user = req.dbUser!;
  const { startDate, endDate } = getDateRange(month, year);

  const txs = await db
    .select()
    .from(transactionsTable)
    .where(
      and(
        eq(transactionsTable.userId, user.id),
        gte(transactionsTable.transactionDate, startDate),
        lte(transactionsTable.transactionDate, endDate)
      )
    )
    .orderBy(desc(transactionsTable.transactionDate));

  let totalIncome = 0;
  let totalExpense = 0;

  for (const tx of txs) {
    if (tx.type === "income") totalIncome += Number(tx.amount);
    else totalExpense += Number(tx.amount);
  }

  const categories = await db.select().from(categoriesTable);
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const categoryTotals = new Map<number, { total: number; count: number }>();
  for (const tx of txs) {
    if (tx.type === "expense") {
      const existing = categoryTotals.get(tx.categoryId) ?? { total: 0, count: 0 };
      existing.total += Number(tx.amount);
      existing.count += 1;
      categoryTotals.set(tx.categoryId, existing);
    }
  }

  const topCategories = [...categoryTotals.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)
    .map(([catId, data]) => {
      const cat = catMap.get(catId);
      return {
        categoryId: catId,
        categoryName: cat?.name ?? "Unknown",
        categoryIcon: cat?.icon ?? "circle",
        categoryColor: cat?.color ?? "#888888",
        total: data.total,
        percentage: totalExpense > 0 ? Math.round((data.total / totalExpense) * 100) : 0,
        transactionCount: data.count,
      };
    });

  const recentTransactions = txs.slice(0, 10).map((tx) => {
    const cat = catMap.get(tx.categoryId);
    return {
      id: tx.id,
      userId: tx.userId,
      userName: user.name,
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

  const budgets = await db
    .select()
    .from(budgetsTable)
    .where(
      and(
        eq(budgetsTable.userId, user.id),
        eq(budgetsTable.month, month),
        eq(budgetsTable.year, year)
      )
    );

  const budgetAlerts = await Promise.all(
    budgets.map(async (budget) => {
      const spentResult = await db
        .select({ total: sum(transactionsTable.amount) })
        .from(transactionsTable)
        .where(
          and(
            eq(transactionsTable.userId, user.id),
            eq(transactionsTable.categoryId, budget.categoryId),
            eq(transactionsTable.type, "expense"),
            gte(transactionsTable.transactionDate, startDate),
            lte(transactionsTable.transactionDate, endDate)
          )
        );
      const spent = Number(spentResult[0]?.total ?? 0);
      const amount = Number(budget.amount);
      const percentUsed = amount > 0 ? Math.round((spent / amount) * 100) : 0;
      const cat = catMap.get(budget.categoryId);
      return {
        id: budget.id,
        userId: budget.userId,
        categoryId: budget.categoryId,
        categoryName: cat?.name ?? "Unknown",
        categoryIcon: cat?.icon ?? "circle",
        categoryColor: cat?.color ?? "#888888",
        amount,
        spent,
        remaining: amount - spent,
        percentUsed,
        month: budget.month,
        year: budget.year,
        createdAt: budget.createdAt,
      };
    })
  );

  res.json({
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    transactionCount: txs.length,
    topCategories,
    recentTransactions,
    budgetAlerts: budgetAlerts.filter((b) => b.percentUsed >= 80),
  });
});

router.get("/summary/family", async (req, res) => {
  const now = new Date();
  const month = Number(req.query.month ?? now.getMonth() + 1);
  const year = Number(req.query.year ?? now.getFullYear());
  const { startDate, endDate } = getDateRange(month, year);

  const allUsers = await db.select().from(usersTable);
  const categories = await db.select().from(categoriesTable);
  const catMap = new Map(categories.map((c) => [c.id, c]));

  let totalIncome = 0;
  let totalExpense = 0;
  const familyCategoryTotals = new Map<number, { total: number; count: number }>();

  const members = await Promise.all(
    allUsers.map(async (u) => {
      const txs = await db
        .select()
        .from(transactionsTable)
        .where(
          and(
            eq(transactionsTable.userId, u.id),
            gte(transactionsTable.transactionDate, startDate),
            lte(transactionsTable.transactionDate, endDate)
          )
        );

      let memberIncome = 0;
      let memberExpense = 0;
      for (const tx of txs) {
        if (tx.type === "income") {
          memberIncome += Number(tx.amount);
          totalIncome += Number(tx.amount);
        } else {
          memberExpense += Number(tx.amount);
          totalExpense += Number(tx.amount);
          const existing = familyCategoryTotals.get(tx.categoryId) ?? { total: 0, count: 0 };
          existing.total += Number(tx.amount);
          existing.count += 1;
          familyCategoryTotals.set(tx.categoryId, existing);
        }
      }

      return {
        userId: u.id,
        name: u.name,
        role: u.role,
        totalIncome: memberIncome,
        totalExpense: memberExpense,
        balance: memberIncome - memberExpense,
        transactionCount: txs.length,
      };
    })
  );

  const topCategories = [...familyCategoryTotals.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)
    .map(([catId, data]) => {
      const cat = catMap.get(catId);
      return {
        categoryId: catId,
        categoryName: cat?.name ?? "Unknown",
        categoryIcon: cat?.icon ?? "circle",
        categoryColor: cat?.color ?? "#888888",
        total: data.total,
        percentage: totalExpense > 0 ? Math.round((data.total / totalExpense) * 100) : 0,
        transactionCount: data.count,
      };
    });

  res.json({
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    members,
    topCategories,
  });
});

router.get("/summary/report", async (req, res) => {
  const month = Number(req.query.month);
  const year = Number(req.query.year);

  if (!month || !year) {
    res.status(400).json({ error: "month and year are required" });
    return;
  }

  const user = req.dbUser!;
  const { startDate, endDate } = getDateRange(month, year);

  const txs = await db
    .select()
    .from(transactionsTable)
    .where(
      and(
        eq(transactionsTable.userId, user.id),
        gte(transactionsTable.transactionDate, startDate),
        lte(transactionsTable.transactionDate, endDate)
      )
    );

  let totalIncome = 0;
  let totalExpense = 0;
  const categoryBreakdown = new Map<number, number>();

  for (const tx of txs) {
    if (tx.type === "income") totalIncome += Number(tx.amount);
    else {
      totalExpense += Number(tx.amount);
      categoryBreakdown.set(tx.categoryId, (categoryBreakdown.get(tx.categoryId) ?? 0) + Number(tx.amount));
    }
  }

  const categories = await db.select().from(categoriesTable);
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const topSpending = [...categoryBreakdown.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([catId, total]) => `${catMap.get(catId)?.name ?? "Lainnya"}: Rp ${total.toLocaleString("id-ID")}`);

  const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const monthName = monthNames[month - 1];
  const balance = totalIncome - totalExpense;

  const prompt = `Kamu adalah asisten keuangan keluarga yang ramah. Buat ringkasan bulanan keuangan dalam Bahasa Indonesia yang hangat dan personal untuk bulan ${monthName} ${year}.

Data keuangan:
- Total pemasukan: Rp ${totalIncome.toLocaleString("id-ID")}
- Total pengeluaran: Rp ${totalExpense.toLocaleString("id-ID")}
- Saldo: Rp ${balance.toLocaleString("id-ID")}
- Jumlah transaksi: ${txs.length}
- Pengeluaran terbesar: ${topSpending.join(", ")}

Tulis narasi 2-3 paragraf yang:
1. Merangkum kondisi keuangan bulan ini
2. Memberi pujian atau saran yang konstruktif
3. Memberi motivasi untuk bulan depan

Kembalikan HANYA narasi teks biasa, tidak ada format JSON atau markdown.`;

  const result = await geminiClient.generateContent({
    model: "gemini-2.0-flash-lite",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
  });

  const narrative = result.candidates?.[0]?.content?.parts?.[0]?.text ?? "Laporan bulan ini belum tersedia.";

  const highlights: string[] = [];
  if (balance > 0) highlights.push(`Berhasil menabung Rp ${balance.toLocaleString("id-ID")}`);
  if (topSpending[0]) highlights.push(`Pengeluaran terbesar: ${topSpending[0]}`);
  if (txs.length > 0) highlights.push(`Total ${txs.length} transaksi tercatat`);

  res.json({
    month,
    year,
    narrative,
    totalIncome,
    totalExpense,
    balance,
    highlights,
  });
});

export default router;
