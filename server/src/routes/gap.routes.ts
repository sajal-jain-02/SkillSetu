import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth.middleware";
import {
  listUserGaps,
  markGapStudied,
  startMiniRetest,
} from "../modules/gaps/gap-state.machine";
import { GapError } from "../modules/gaps/gap.types";
import { ActiveAssessmentConflictError, QuizError } from "../modules/quiz/quiz.types";
import { getGapResources } from "../modules/remediation/remediation-resource.service";
import { RemediationError } from "../modules/remediation/remediation.types";

export const gapsRouter = Router();

const gapIdParamSchema = z.object({
  id: z.string().uuid("Invalid gap ID."),
});

const listGapsQuerySchema = z.object({
  status: z.enum(["SUSPECTED", "LEARNING", "CLEARED"]).optional(),
});

const studyBodySchema = z
  .object({
    studied: z.boolean().optional(),
  })
  .optional();

function handleGapRouteError(
  err: unknown,
  res: import("express").Response,
  next: import("express").NextFunction
) {
  if (err instanceof ActiveAssessmentConflictError) {
    res.status(409).json({
      error: err.message,
      activeAssessmentId: err.activeAssessmentId,
    });
    return;
  }
  if (
    err instanceof GapError ||
    err instanceof RemediationError ||
    err instanceof QuizError
  ) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  next(err);
}

gapsRouter.get("/", requireAuth, async (req, res, next) => {
  const query = listGapsQuerySchema.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({
      error: query.error.issues[0]?.message ?? "Invalid status filter.",
    });
    return;
  }

  try {
    const gaps = await listUserGaps(prisma, req.user!.id, query.data.status);
    res.status(200).json({ gaps });
  } catch (err) {
    handleGapRouteError(err, res, next);
  }
});

gapsRouter.patch("/:id/study", requireAuth, async (req, res, next) => {
  const params = gapIdParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({
      error: params.error.issues[0]?.message ?? "Invalid gap ID.",
    });
    return;
  }
  const body = studyBodySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({
      error: body.error.issues[0]?.message ?? "Invalid study payload.",
    });
    return;
  }

  try {
    const gap = await markGapStudied(
      prisma,
      req.user!.id,
      params.data.id,
      body.data?.studied ?? true
    );
    res.status(200).json({ gap });
  } catch (err) {
    handleGapRouteError(err, res, next);
  }
});

gapsRouter.get("/:id/resources", requireAuth, async (req, res, next) => {
  const params = gapIdParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({
      error: params.error.issues[0]?.message ?? "Invalid gap ID.",
    });
    return;
  }

  try {
    const resources = await getGapResources(
      prisma,
      req.user!.id,
      params.data.id
    );
    res.status(200).json({ resources });
  } catch (err) {
    handleGapRouteError(err, res, next);
  }
});

gapsRouter.post("/:id/retest", requireAuth, async (req, res, next) => {
  const params = gapIdParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({
      error: params.error.issues[0]?.message ?? "Invalid gap ID.",
    });
    return;
  }

  try {
    const assessment = await startMiniRetest(
      prisma,
      req.user!.id,
      params.data.id
    );
    res.status(201).json({ assessment });
  } catch (err) {
    handleGapRouteError(err, res, next);
  }
});
