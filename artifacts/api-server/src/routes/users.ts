import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { clerkAuth, requireAuth, getClerkUserId } from "../middlewares/auth";
import { UpsertMyProfileBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.use(clerkAuth);

router.get("/users/me", async (req, res) => {
  const clerkUserId = getClerkUserId(req);
  if (!clerkUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const users = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, clerkUserId)).limit(1);
  const user = users[0];

  if (!user) {
    res.status(401).json({ error: "Profile not found" });
    return;
  }

  res.json(user);
});

router.put("/users/me", async (req, res) => {
  const clerkUserId = getClerkUserId(req);
  if (!clerkUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = UpsertMyProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }

  const { name, role, avatarUrl } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, clerkUserId)).limit(1);

  let user;
  if (existing[0]) {
    const updated = await db
      .update(usersTable)
      .set({ name, role, avatarUrl: avatarUrl ?? null })
      .where(eq(usersTable.clerkUserId, clerkUserId))
      .returning();
    user = updated[0];
  } else {
    const inserted = await db
      .insert(usersTable)
      .values({ clerkUserId, name, role, avatarUrl: avatarUrl ?? null })
      .returning();
    user = inserted[0];
  }

  res.json(user);
});

router.get("/users/family", requireAuth, async (req, res) => {
  const allUsers = await db.select().from(usersTable).orderBy(usersTable.createdAt);
  res.json(allUsers);
});

export default router;
