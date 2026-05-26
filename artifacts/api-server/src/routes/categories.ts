import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { categoriesTable } from "@workspace/db/schema";
import { clerkAuth, requireAuth } from "../middlewares/auth";
import { CreateCategoryBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.use(clerkAuth, requireAuth);

router.get("/categories", async (_req, res) => {
  const categories = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
  res.json(categories);
});

router.post("/categories", async (req, res) => {
  const parsed = CreateCategoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const inserted = await db
    .insert(categoriesTable)
    .values({ ...parsed.data, isDefault: false })
    .returning();

  res.status(201).json(inserted[0]);
});

export default router;
