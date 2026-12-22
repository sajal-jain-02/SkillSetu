import type { Role } from "@prisma/client";

export interface VerifiedJwtClaims {
  authId: string;
  email: string;
  name: string;
}

export interface AuthUser {
  id: string;
  authId: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export type AuthErrorCode = "UNAUTHORIZED";

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(message = "Unauthorized", code: AuthErrorCode = "UNAUTHORIZED") {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}
