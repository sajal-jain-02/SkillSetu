import "dotenv/config";
import express from "express";
import cors from "cors";
import {
  createAuthRateLimiter,
  type AuthRateLimiterOptions,
} from "./middleware/rate-limit.middleware";
import { securityHeaders } from "./middleware/security-headers.middleware";
import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware";
import { assertStartupEnv } from "./lib/env";
import { prisma } from "./lib/prisma";
import { meRouter } from "./routes/me.routes";
import { adminRouter } from "./routes/admin.routes";
import { skillsRouter } from "./routes/skill.routes";
import { assessmentsRouter } from "./routes/assessment.routes";
import { gapsRouter } from "./routes/gap.routes";
import { dashboardRouter } from "./routes/dashboard.routes";
import { roleRouter } from "./routes/role.routes";
import { ingestionRouter } from "./routes/ingestion.routes";
import { questionRouter } from "./routes/question.routes";

export interface CreateAppOptions {
  rateLimit?: AuthRateLimiterOptions;
  clientOrigin?: string;
}

export function parseAllowedOrigins(raw: string): string[] {
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  app.set("trust proxy", 1);
  const rawOrigin =
    options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  const allowedOrigins = new Set(parseAllowedOrigins(rawOrigin));

  app.use(securityHeaders);
  app.use(
    cors({
      credentials: true,
      origin: (origin, callback) => {
        // Allow requests with no Origin header (e.g. curl, server-to-server, tests)
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        // Cleanly deny unlisted origins without throwing a 500 error
        callback(null, false);
      },
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: "ok",
        service: "skillsetu-server",
        database: "ok",
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: "error",
        service: "skillsetu-server",
        database: "unavailable",
        timestamp: new Date().toISOString(),
      });
    }
  });

  const authRateLimiter = createAuthRateLimiter(options.rateLimit);
  app.use("/api/me", authRateLimiter, meRouter);
  app.use("/api/admin", authRateLimiter, adminRouter);
  app.use("/api/skills", authRateLimiter, skillsRouter);
  app.use("/api/assessments", authRateLimiter, assessmentsRouter);
  app.use("/api/gaps", authRateLimiter, gapsRouter);
  app.use("/api/dashboard", authRateLimiter, dashboardRouter);
  app.use("/api/roles", authRateLimiter, roleRouter);
  app.use("/api/ingestion", authRateLimiter, ingestionRouter);
  app.use("/api/questions", authRateLimiter, questionRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
const port = Number(process.env.PORT ?? 4000);

if (require.main === module) {
  assertStartupEnv();
  const server = app.listen(port, () => {
    console.log(`SkillSetu server listening on http://localhost:${port}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] Received ${signal}, shutting down gracefully...`);
    server.close(async (closeErr) => {
      let exitCode = closeErr ? 1 : 0;
      try {
        await prisma.$disconnect();
      } catch (err) {
        console.error("[server] Error disconnecting Prisma:", err);
        exitCode = 1;
      }
      process.exit(exitCode);
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

export { app };
