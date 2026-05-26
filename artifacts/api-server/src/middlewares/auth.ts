import { clerkMiddleware, getAuth } from "@clerk/express";
import { type Request, type Response, type NextFunction, type RequestHandler } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import type { User } from "@workspace/db/schema";

export const clerkAuth = clerkMiddleware() as RequestHandler;

declare global {
  namespace Express {
    interface Request {
      dbUser?: User;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const users = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, auth.userId)).limit(1);
  const user = users[0];

  if (!user) {
    res.status(401).json({ error: "Profile not found. Please complete onboarding." });
    return;
  }

  req.dbUser = user;
  next();
}

export async function requireAuthOptional(req: Request, res: Response, next: NextFunction): Promise<void> {
  const auth = getAuth(req);
  if (!auth.userId) {
    next();
    return;
  }

  const users = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, auth.userId)).limit(1);
  req.dbUser = users[0];
  next();
}

export function getClerkUserId(req: Request): string | null {
  const auth = getAuth(req);
  return auth.userId ?? null;
}
