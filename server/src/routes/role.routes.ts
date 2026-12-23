import { Router, type NextFunction, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth.middleware";
import { createAuthRateLimiter } from "../middleware/rate-limit.middleware";
import { analyzeJobDescription } from "../modules/ingestion/jd-analyzer.service";
import { IngestionError } from "../modules/ingestion/ingestion.types";
import {
  activateTargetRole,
  createTargetRole,
  getUserRoleReadiness,
  listPredefinedRoles,
  listUserTargetRoles,
} from "../modules/roles/role.service";
import { RoleError } from "../modules/roles/role.types";

export const roleRouter = Router();

const aiAnalysisLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
});

const uuidParamSchema = z.object({
  id: z.string().uuid("Invalid target role ID."),
});

const createTargetRoleSchema = z.object({
  source: z.enum(["PREDEFINED", "JD"]),
  jobRoleId: z.string().uuid("Invalid jobRoleId.").optional(),
  name: z.string().trim().min(1).max(120).optional(),
  skills: z
    .array(
      z.object({
        skillId: z.string().uuid("Invalid skillId."),
        targetLevel: z
          .enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"])
          .optional(),
      })
    )
    .optional(),
});

const analyzeJdSchema = z.object({
  jdText: z.string().trim().min(30, "Job description must be at least 30 characters."),
  saveTarget: z.boolean().optional(),
});

function handleRoleError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof RoleError || err instanceof IngestionError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  next(err);
}

roleRouter.get("/predefined", requireAuth, async (_req, res, next) => {
  try {
    const roles = await listPredefinedRoles(prisma);
    res.status(200).json({ roles });
  } catch (err) {
    handleRoleError(err, res, next);
  }
});

roleRouter.get("/targets", requireAuth, async (req, res, next) => {
  try {
    const targets = await listUserTargetRoles(prisma, req.user!.id);
    res.status(200).json({ targets });
  } catch (err) {
    handleRoleError(err, res, next);
  }
});

roleRouter.post("/target", requireAuth, async (req, res, next) => {
  const parsed = createTargetRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid target role payload.",
    });
    return;
  }

  try {
    const targetRole = await createTargetRole(
      prisma,
      req.user!.id,
      parsed.data
    );
    res.status(201).json({ targetRole });
  } catch (err) {
    handleRoleError(err, res, next);
  }
});

roleRouter.patch(
  "/targets/:id/activate",
  requireAuth,
  async (req, res, next) => {
    const params = uuidParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({
        error: params.error.issues[0]?.message ?? "Invalid target role ID.",
      });
      return;
    }

    try {
      const targetRole = await activateTargetRole(
        prisma,
        req.user!.id,
        params.data.id
      );
      res.status(200).json({ targetRole });
    } catch (err) {
      handleRoleError(err, res, next);
    }
  }
);

roleRouter.get("/readiness", requireAuth, async (req, res, next) => {
  try {
    const readiness = await getUserRoleReadiness(prisma, req.user!.id);
    res.status(200).json(readiness);
  } catch (err) {
    handleRoleError(err, res, next);
  }
});

roleRouter.post(
  "/jd/analyze",
  requireAuth,
  aiAnalysisLimiter,
  async (req, res, next) => {
    const parsed = analyzeJdSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          parsed.error.issues[0]?.message ?? "Invalid job description payload.",
      });
      return;
    }

    try {
      const analysis = await analyzeJobDescription({
        store: prisma,
        userId: req.user!.id,
        jdText: parsed.data.jdText,
        saveTarget: parsed.data.saveTarget,
      });
      res.status(200).json({ analysis });
    } catch (err) {
      handleRoleError(err, res, next);
    }
  }
);
