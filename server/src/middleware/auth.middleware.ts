import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { AuthError } from "../modules/auth/auth.types";
import { verifySupabaseJwt } from "../modules/auth/jwt-verify.service";
import { resolveOrProvisionUser } from "../modules/auth/user-provision.service";

const USER_CACHE_TTL_MS = 60_000;
const userCache = new Map<
  string,
  { user: NonNullable<Express.Request["user"]>; expiresAt: number }
>();

function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

/**
 * Verifies the Supabase Bearer JWT locally, resolves/provisions the User in
 * PostgreSQL (cached briefly in memory to avoid redundant DB round-trips),
 * and attaches `req.user`. Rejects invalid/missing tokens with 401.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const claims = await verifySupabaseJwt(token);
    const now = Date.now();
    const cacheEnabled = !process.env.VITEST;
    if (cacheEnabled) {
      const cached = userCache.get(claims.authId);
      if (cached && cached.expiresAt > now) {
        req.user = cached.user;
        next();
        return;
      }
    }

    const user = await resolveOrProvisionUser(prisma, claims);
    if (cacheEnabled) {
      userCache.set(claims.authId, { user, expiresAt: now + USER_CACHE_TTL_MS });
    }
    req.user = user;
    next();
  } catch (err) {
    if (err instanceof AuthError) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    next(err);
  }
}

/**
 * Enforces `req.user.role === "ADMIN"` after `requireAuth`.
 */
export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (req.user.role !== "ADMIN") {
    res.status(403).json({ error: "Forbidden: admin access required" });
    return;
  }
  next();
}
