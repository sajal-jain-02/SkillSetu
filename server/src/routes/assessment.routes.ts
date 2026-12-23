import { Router } from "express";
import { z } from "zod";
import { SYSTEM_CONFIG } from "../../config/constants";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth.middleware";
import {
  abandonAssessment,
  getActiveAssessment,
  saveDraftAnswer,
  startAssessment,
} from "../modules/quiz/assessment.service";
import { ActiveAssessmentConflictError, QuizError } from "../modules/quiz/quiz.types";
import { getAssessmentResult, submitAssessment } from "../modules/scoring/scoring.engine";
import { ScoringError } from "../modules/scoring/scoring.types";

export const assessmentsRouter = Router();

const uuidParamSchema = z.object({
  id: z.string().uuid("Invalid assessment ID."),
});

const startAssessmentSchema = z
  .object({
    mode: z.enum(["SINGLE", "ALL_IN_ONE"]),
    skills: z
      .array(
        z.object({
          skillId: z.string().uuid("Invalid skillId."),
          level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
        })
      )
      .min(1)
      .max(SYSTEM_CONFIG.ALL_IN_ONE_MAX_SKILLS),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "SINGLE" && data.skills.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "SINGLE mode requires exactly 1 skill.",
        path: ["skills"],
      });
    }
    if (data.mode === "ALL_IN_ONE") {
      const uniqueIds = new Set(data.skills.map((s) => s.skillId));
      if (uniqueIds.size !== data.skills.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Duplicate skills are not allowed in ALL_IN_ONE mode.",
          path: ["skills"],
        });
      }
    }
  });

const saveAnswerSchema = z.object({
  questionId: z.string().uuid("Invalid questionId."),
  chosenIndex: z.number().int().min(0).max(3).nullable(),
});

assessmentsRouter.post("/start", requireAuth, async (req, res, next) => {
  const parsed = startAssessmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid assessment payload.",
    });
    return;
  }

  try {
    const assessment = await startAssessment(
      prisma,
      req.user!.id,
      parsed.data
    );
    res.status(201).json({ assessment });
  } catch (err) {
    if (err instanceof ActiveAssessmentConflictError) {
      res.status(409).json({
        error: err.message,
        activeAssessmentId: err.activeAssessmentId,
      });
      return;
    }
    if (err instanceof QuizError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

// Registered before /:id/* so "active" is never parsed as an assessment UUID
assessmentsRouter.get("/active", requireAuth, async (req, res, next) => {
  try {
    const assessment = await getActiveAssessment(prisma, req.user!.id);
    res.status(200).json({ assessment });
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.patch("/:id/answer", requireAuth, async (req, res, next) => {
  const params = uuidParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.issues[0]?.message ?? "Invalid ID." });
    return;
  }
  const body = saveAnswerSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({
      error: body.error.issues[0]?.message ?? "Invalid answer payload.",
    });
    return;
  }

  try {
    const answer = await saveDraftAnswer(
      prisma,
      req.user!.id,
      params.data.id,
      body.data.questionId,
      body.data.chosenIndex
    );
    res.status(200).json({ answer });
  } catch (err) {
    if (err instanceof QuizError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

assessmentsRouter.post("/:id/abandon", requireAuth, async (req, res, next) => {
  const params = uuidParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.issues[0]?.message ?? "Invalid ID." });
    return;
  }

  try {
    const result = await abandonAssessment(
      prisma,
      req.user!.id,
      params.data.id
    );
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof QuizError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

assessmentsRouter.post("/:id/submit", requireAuth, async (req, res, next) => {
  const params = uuidParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.issues[0]?.message ?? "Invalid ID." });
    return;
  }

  try {
    const result = await submitAssessment(prisma, req.user!.id, params.data.id);
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof ScoringError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

assessmentsRouter.get("/:id/result", requireAuth, async (req, res, next) => {
  const params = uuidParamSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.issues[0]?.message ?? "Invalid ID." });
    return;
  }

  try {
    const result = await getAssessmentResult(
      prisma,
      req.user!.id,
      params.data.id
    );
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof ScoringError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});
