import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  jwtVerify,
  type JWTPayload,
} from "jose";
import { AuthError, type VerifiedJwtClaims } from "./auth.types";

export interface JwtVerifyConfig {
  jwtSecret?: string;
  supabaseUrl?: string;
}

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getCachedJwks(supabaseUrl: string): ReturnType<typeof createRemoteJWKSet> {
  const normalizedBase = supabaseUrl.replace(/\/+$/, "");
  const jwksUrl = `${normalizedBase}/auth/v1/.well-known/jwks.json`;
  let jwks = jwksCache.get(jwksUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUrl));
    jwksCache.set(jwksUrl, jwks);
  }
  return jwks;
}

function extractName(payload: JWTPayload): string {
  const metadata = payload.user_metadata;
  if (metadata && typeof metadata === "object") {
    const record = metadata as Record<string, unknown>;
    const rawName =
      typeof record.name === "string"
        ? record.name
        : typeof record.full_name === "string"
          ? record.full_name
          : "";
    const trimmed = rawName.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return "Learner";
}

/**
 * Verifies a Supabase Auth JWT locally using `jose` without making per-request
 * HTTP calls to Supabase Auth. Supports HS256 (shared secret) and ES256/RS256
 * (cached JWKS). Never trusts `role` from JWT claims or `user_metadata`.
 */
export async function verifySupabaseJwt(
  token: string,
  config?: JwtVerifyConfig
): Promise<VerifiedJwtClaims> {
  const trimmedToken = token.trim();
  if (!trimmedToken) {
    throw new AuthError("Missing bearer token");
  }

  let alg: string | undefined;
  try {
    const header = decodeProtectedHeader(trimmedToken);
    alg = header.alg;
  } catch {
    throw new AuthError("Malformed JWT header");
  }

  const supabaseUrl = (config?.supabaseUrl ?? process.env.SUPABASE_URL ?? "").trim();
  const jwtSecret = (config?.jwtSecret ?? process.env.SUPABASE_JWT_SECRET ?? "").trim();
  const issuer = supabaseUrl
    ? `${supabaseUrl.replace(/\/+$/, "")}/auth/v1`
    : undefined;

  let payload: JWTPayload;
  try {
    if (alg === "HS256") {
      if (!jwtSecret) {
        throw new AuthError("JWT secret is not configured");
      }
      const key = new TextEncoder().encode(jwtSecret);
      const verified = await jwtVerify(trimmedToken, key, {
        algorithms: ["HS256"],
        audience: "authenticated",
        ...(issuer ? { issuer } : {}),
      });
      payload = verified.payload;
    } else if (alg === "ES256" || alg === "RS256") {
      if (!supabaseUrl) {
        throw new AuthError("Supabase URL is not configured for JWKS");
      }
      const jwks = getCachedJwks(supabaseUrl);
      const verified = await jwtVerify(trimmedToken, jwks, {
        algorithms: ["ES256", "RS256"],
        audience: "authenticated",
        ...(issuer ? { issuer } : {}),
      });
      payload = verified.payload;
    } else {
      throw new AuthError("Unsupported JWT algorithm");
    }
  } catch (err) {
    if (err instanceof AuthError) {
      throw err;
    }
    throw new AuthError("Invalid or expired JWT");
  }

  const authId = typeof payload.sub === "string" ? payload.sub.trim() : "";
  const email = typeof payload.email === "string" ? payload.email.trim() : "";

  if (!authId || !email) {
    throw new AuthError("JWT missing required sub or email claim");
  }

  return {
    authId,
    email,
    name: extractName(payload),
  };
}
