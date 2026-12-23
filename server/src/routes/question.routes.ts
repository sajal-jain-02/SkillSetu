import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth.middleware";
import { createAuthRateLimiter } from "../middleware/rate-limit.middleware";
import { submitReportSchema } from "../modules/moderation/moderation.schema";
import { ModerationError } from "../modules/moderation/moderation.types";
import { submitQuestionReport } from "../modules/moderation/report.service";

export const questionRouter = Router();

const reportLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
});

const questionIdParamSchema = z.string().uuid("Invalid question id.");

questionRouter.post(
  "/:id/report",
  requireAuth,
  reportLimiter,
  async (req, res, next) => {
    const parsedId = questionIdParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: parsedId.error.issues[0]?.message ?? "Invalid question id." });
      return;
    }

    const parsedBody = submitReportSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? "Invalid report payload.",
      });
      return;
    }

    try {
      const result = await submitQuestionReport(
        prisma,
        req.user!.id,
        parsedId.data,
        parsedBody.data
      );
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof ModerationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  }
);
