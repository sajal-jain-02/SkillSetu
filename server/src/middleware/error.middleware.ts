import type { NextFunction, Request, Response } from "express";

interface HttpLikeError extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
}

/**
 * Centralized JSON 404 handler for unmatched routes.
 */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: "Route not found." });
}

/**
 * Centralized JSON error handler.
 * - Maps malformed JSON body parse errors to 400.
 * - Masks internal 500 error messages in production.
 * - Never includes stack traces in production responses.
 * - Never logs request bodies or resume text.
 */
export function errorHandler(
  err: HttpLikeError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (res.headersSent) {
    return;
  }

  const isJsonParseError =
    err.type === "entity.parse.failed" ||
    (err instanceof SyntaxError && (err.status === 400 || err.statusCode === 400));

  if (isJsonParseError) {
    res.status(400).json({ error: "Invalid JSON payload." });
    return;
  }

  const rawStatus = err.statusCode ?? err.status;
  const status =
    typeof rawStatus === "number" && rawStatus >= 400 && rawStatus < 600
      ? rawStatus
      : 500;

  const isProduction = process.env.NODE_ENV === "production";
  const safeMessage =
    status >= 500 && isProduction
      ? "Internal server error."
      : err.message || "Internal server error.";

  if (process.env.NODE_ENV !== "test") {
    // Log strictly request metadata and error summary; never log req.body or resume contents.
    console.error(`[API Error] ${req.method} ${req.path} -> ${status}: ${err.message}`);
  }

  res.status(status).json({ error: safeMessage });
}
