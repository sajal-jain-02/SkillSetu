import rateLimit, { type RateLimitRequestHandler } from "express-rate-limit";

export interface AuthRateLimiterOptions {
  windowMs?: number;
  max?: number;
  skipInTest?: boolean;
}

/**
 * Rate limiter for auth-protected and auth-sensitive endpoints (§D4).
 * Skips automatically when `NODE_ENV === "test"` unless `skipInTest: false`.
 */
export function createAuthRateLimiter(
  options: AuthRateLimiterOptions = {}
): RateLimitRequestHandler {
  const {
    windowMs = 15 * 60 * 1000,
    max = 100,
    skipInTest = true,
  } = options;

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later." },
    skip: () => skipInTest && process.env.NODE_ENV === "test",
  });
}
