import { Prisma } from "@prisma/client";
import type { AuthUser, VerifiedJwtClaims } from "./auth.types";

export interface UserProvisioningStore {
  user: {
    findUnique(args: {
      where: { authId: string };
    }): Promise<AuthUser | null>;
    create(args: {
      data: {
        authId: string;
        email: string;
        name: string;
        role: "LEARNER";
      };
    }): Promise<AuthUser>;
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === "P2002";
  }
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

/**
 * Looks up the User by `authId` first and provisions a `LEARNER` row only when
 * missing (avoiding an unnecessary upsert write on every authenticated request).
 * Recovers cleanly from concurrent first-request `P2002` unique races.
 */
export async function resolveOrProvisionUser(
  store: UserProvisioningStore,
  claims: VerifiedJwtClaims
): Promise<AuthUser> {
  const existing = await store.user.findUnique({
    where: { authId: claims.authId },
  });
  if (existing) {
    return existing;
  }

  try {
    return await store.user.create({
      data: {
        authId: claims.authId,
        email: claims.email,
        name: claims.name.trim() || "Learner",
        role: "LEARNER",
      },
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      const racedUser = await store.user.findUnique({
        where: { authId: claims.authId },
      });
      if (racedUser) {
        return racedUser;
      }
    }
    throw err;
  }
}
