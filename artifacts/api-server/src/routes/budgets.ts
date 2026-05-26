import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { budgetsTable, categoriesTable, transactionsTable } from "@workspace/db/schema";
import { eq, and, gte, lte, sum } from "drizzle-orm";
import { clerkAuth, requireAuth } from "../middlewares/auth";
import { CreateBudgetBody, UpdateBudgetBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.use(clerkAuth, requireAuth);

async function enrichBudgetsWithProgress(budgets: (typeof budgetsTable.$inferSelect)[], userId: number) {
  if (budgets.length === 0) return [];

  const catIds = [...new Set(budgets.map((b) => b.categoryId))];
  const cats = await db
    .select()
    .from(categoriesTable)
    .where(catIds.length === 1 ? eq(categoriesTable.id, catIds[0]!) : undefined);
  const catMap = new Map(cats.map((c) => [c.id, c]));

  const result = await Promise.all(
    budgets.map(async (budget) => {
      const startDate = `${budget.year}-${String(budget.month).padStart(2, "0")}-01`;
      const endDay = new Date(budget.year, budget.month, 0).getDate();
      const endDate = `${budget.year}-${String(budget.month).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;

      const spentResult = await db
        .select({ total: sum(transactionsTable.amount) })
        .from(transactionsTable)
        .where(
          and(
            eq(transactionsTable.userId, userId),
            eq(transactionsTable.categoryId, budget.categoryId),
            eq(transactionsTable.type, "expense"),
            gte(transactionsTable.transactionDate, startDate),
            lte(transactionsTable.transactionDate, endDate),
          )
        );

      const spent = Number(spentResult[0]?.total ?? 0);
      const amount = Number(budget.amount);
      const remaining = amount - spent;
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
        remaining,
        percentUsed,
        month: budget.month,
        year: budget.year,
        createdAt: budget.createdAt,
      };
    })
  );

  return result;
}

router.get("/budgets", async (req, res) => {
  const now = new Date();
  const month = Number(req.query.month ?? now.getMonth() + 1);
  const year = Number(req.query.year ?? now.getFullYear());
  const user = req.dbUser!;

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

  const enriched = await enrichBudgetsWithProgress(budgets, user.id);
  res.json(enriched);
});

router.post("/budgets", async (req, res) => {
  const parsed = CreateBudgetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const user = req.dbUser!;

  const existing = await db
    .select()
    .from(budgetsTable)
    .where(
      and(
        eq(budgetsTable.userId, user.id),
        eq(budgetsTable.categoryId, parsed.data.categoryId),
        eq(budgetsTable.month, parsed.data.month),
        eq(budgetsTable.year, parsed.data.year)
      )
    )
    .limit(1);

  if (existing[0]) {
    const updated = await db
      .update(budgetsTable)
      .set({ amount: String(parsed.data.amount) })
      .where(eq(budgetsTable.id, existing[0].id))
      .returning();
    const enriched = await enrichBudgetsWithProgress([updated[0]!], user.id);
    res.json(enriched[0]);
    return;
  }

  const inserted = await db
    .insert(budgetsTable)
    .values({ userId: user.id, ...parsed.data, amount: String(parsed.data.amount) })
    .returning();

  const enriched = await enrichBudgetsWithProgress([inserted[0]!], user.id);
  res.status(201).json(enriched[0]);
});

router.put("/budgets/:id", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;

  const parsed = UpdateBudgetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const existing = await db
    .select()
    .from(budgetsTable)
    .where(and(eq(budgetsTable.id, id), eq(budgetsTable.userId, user.id)))
    .limit(1);

  if (!existing[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const updated = await db
    .update(budgetsTable)
    .set({ amount: parsed.data.amount !== undefined ? String(parsed.data.amount) : undefined })
    .where(eq(budgetsTable.id, id))
    .returning();

  const enriched = await enrichBudgetsWithProgress([updated[0]!], user.id);
  res.json(enriched[0]);
});

router.delete("/budgets/:id", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;

  const existing = await db
    .select()
    .from(budgetsTable)
    .where(and(eq(budgetsTable.id, id), eq(budgetsTable.userId, user.id)))
    .limit(1);

  if (!existing[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  await db.delete(budgetsTable).where(eq(budgetsTable.id, id));
  res.status(204).send();
});

export default router;
