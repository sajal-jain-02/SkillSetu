import { Router, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAdmin, requireAuth } from "../middleware/auth.middleware";
import { createAuthRateLimiter } from "../middleware/rate-limit.middleware";
import { runQuestionGenerationPipeline } from "../modules/ai/question-pipeline.engine";
import { getAdminAnalytics } from "../modules/admin/admin-analytics.service";
import {
  addSkillAlias,
  createSkill,
  createTopic,
  getCurriculum,
  removeSkillAlias,
  updateSkill,
  updateTopic,
} from "../modules/admin/admin-curriculum.service";
import {
  editAndVerifyQuestion,
  getModerationQueue,
  rejectQuestionReport,
  retireQuestion,
} from "../modules/admin/admin-moderation.service";
import {
  createManualNote,
  listAdminResources,
  refreshTopicVideos,
  updateAdminResource,
} from "../modules/admin/admin-resources.service";
import {
  getAdminUserProfile,
  listAdminUsers,
} from "../modules/admin/admin-users.service";
import {
  createManualNoteSchema,
  createSkillSchema,
  createTopicSchema,
  editAndVerifyQuestionSchema,
  listAdminResourcesQuerySchema,
  refreshTopicVideosSchema,
  rejectReportSchema,
  retireQuestionSchema,
  skillAliasBodySchema,
  updateAdminResourceSchema,
  updateSkillSchema,
  updateTopicSchema,
} from "../modules/admin/admin.schema";
import { AdminError } from "../modules/admin/admin.types";

export const adminRouter = Router();

const aiGenerationLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
});

const uuidSchema = z.string().uuid("Invalid id parameter.");

const generateQuestionsSchema = z.object({
  topicId: z.string().uuid("Invalid topicId."),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  count: z.number().int().min(1).max(12).default(4),
});

function handleAdminRouteError(
  err: unknown,
  res: Response,
  next: (err?: unknown) => void
) {
  if (err instanceof AdminError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  next(err);
}

function parseCompositeAliasToken(
  token: string
): { skillId: string; alias: string } | null {
  let decoded = token;
  if (!decoded.includes("::")) {
    try {
      decoded = Buffer.from(token, "base64url").toString("utf8");
    } catch {
      return null;
    }
  }
  const sepIndex = decoded.indexOf("::");
  if (sepIndex === -1) return null;
  const skillId = decoded.slice(0, sepIndex);
  const alias = decoded.slice(sepIndex + 2);
  if (!uuidSchema.safeParse(skillId).success || !alias.trim()) {
    return null;
  }
  return { skillId, alias };
}

adminRouter.get("/ping", requireAuth, requireAdmin, (req, res) => {
  res.status(200).json({
    ok: true,
    role: req.user!.role,
  });
});

adminRouter.post(
  "/questions/generate",
  requireAuth,
  requireAdmin,
  aiGenerationLimiter,
  async (req, res, next) => {
    const parsed = generateQuestionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid generation payload.",
      });
      return;
    }

    try {
      const topic = await prisma.topic.findFirst({
        where: { id: parsed.data.topicId },
        select: {
          id: true,
          name: true,
          level: true,
          skill: { select: { name: true } },
        },
      });

      if (!topic) {
        res.status(404).json({ error: "Topic not found." });
        return;
      }

      if (parsed.data.level !== undefined && parsed.data.level !== topic.level) {
        res.status(400).json({
          error: `Level mismatch: topic belongs to ${topic.level}, got ${parsed.data.level}.`,
        });
        return;
      }

      const summary = await runQuestionGenerationPipeline({
        store: prisma,
        topicId: topic.id,
        topicName: topic.name,
        skillName: topic.skill.name,
        level: topic.level,
        count: parsed.data.count,
      });

      res.status(200).json({ summary });
    } catch (err) {
      next(err);
    }
  }
);

// ── Moderation & Analytics ───────────────────────────────────────────────────

adminRouter.get(
  "/moderation/queue",
  requireAuth,
  requireAdmin,
  async (_req, res, next) => {
    try {
      const queue = await getModerationQueue(prisma);
      res.status(200).json(queue);
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.patch(
  "/questions/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid question id." });
      return;
    }
    const parsedBody = editAndVerifyQuestionSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? "Invalid question update.",
      });
      return;
    }

    try {
      const result = await editAndVerifyQuestion(
        prisma,
        parsedId.data,
        parsedBody.data
      );
      res.status(200).json(result);
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.post(
  "/questions/:id/retire",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid question id." });
      return;
    }
    const parsedBody = retireQuestionSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? "Invalid retire payload.",
      });
      return;
    }

    try {
      const result = await retireQuestion(
        prisma,
        parsedId.data,
        parsedBody.data.adminNote
      );
      res.status(200).json(result);
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.post(
  "/reports/:id/reject",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid report id." });
      return;
    }
    const parsedBody = rejectReportSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? "Invalid reject payload.",
      });
      return;
    }

    try {
      const result = await rejectQuestionReport(
        prisma,
        parsedId.data,
        parsedBody.data.adminNote
      );
      res.status(200).json(result);
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.get(
  "/analytics",
  requireAuth,
  requireAdmin,
  async (_req, res, next) => {
    try {
      const analytics = await getAdminAnalytics(prisma);
      res.status(200).json(analytics);
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

// ── Curriculum (Skills, Aliases, Topics) ─────────────────────────────────────

adminRouter.get(
  "/curriculum",
  requireAuth,
  requireAdmin,
  async (_req, res, next) => {
    try {
      const skills = await getCurriculum(prisma);
      res.status(200).json({ skills });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.post(
  "/skills",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsed = createSkillSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid skill payload.",
      });
      return;
    }

    try {
      const skill = await createSkill(prisma, parsed.data);
      res.status(201).json({ skill });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.patch(
  "/skills/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid skill id." });
      return;
    }
    const parsedBody = updateSkillSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? "Invalid skill update.",
      });
      return;
    }

    try {
      const skill = await updateSkill(prisma, parsedId.data, parsedBody.data);
      res.status(200).json({ skill });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.post(
  "/skills/:id/aliases",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid skill id." });
      return;
    }
    const parsedBody = skillAliasBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? "Invalid alias payload.",
      });
      return;
    }

    try {
      const skill = await addSkillAlias(
        prisma,
        parsedId.data,
        parsedBody.data.alias
      );
      res.status(201).json({ skill });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.delete(
  "/skills/:id/aliases",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid skill id." });
      return;
    }
    const rawAlias =
      typeof req.body?.alias === "string"
        ? req.body.alias
        : typeof req.query.alias === "string"
          ? req.query.alias
          : undefined;
    const parsedAlias = skillAliasBodySchema.safeParse({ alias: rawAlias });
    if (!parsedAlias.success) {
      res.status(400).json({
        error: parsedAlias.error.issues[0]?.message ?? "Alias is required.",
      });
      return;
    }

    try {
      const skill = await removeSkillAlias(
        prisma,
        parsedId.data,
        parsedAlias.data.alias
      );
      res.status(200).json({ skill });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.delete(
  "/aliases/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const rawToken = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;
    const parsed = parseCompositeAliasToken(rawToken ?? "");
    if (!parsed) {
      res.status(400).json({
        error: "Invalid alias token. Expected <skillId>::<alias> or base64url.",
      });
      return;
    }

    try {
      const skill = await removeSkillAlias(prisma, parsed.skillId, parsed.alias);
      res.status(200).json({ skill });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.post(
  "/topics",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsed = createTopicSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid topic payload.",
      });
      return;
    }

    try {
      const topic = await createTopic(prisma, parsed.data);
      res.status(201).json({ topic });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.patch(
  "/topics/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid topic id." });
      return;
    }
    const parsedBody = updateTopicSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? "Invalid topic update.",
      });
      return;
    }

    try {
      const topic = await updateTopic(prisma, parsedId.data, parsedBody.data);
      res.status(200).json({ topic });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

// ── Remedial Resources ───────────────────────────────────────────────────────

adminRouter.get(
  "/resources",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsed = listAdminResourcesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid resource query.",
      });
      return;
    }

    try {
      const resources = await listAdminResources(prisma, parsed.data);
      res.status(200).json({ resources });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.patch(
  "/resources/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid resource id." });
      return;
    }
    const parsedBody = updateAdminResourceSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? "Invalid resource update.",
      });
      return;
    }

    try {
      const resource = await updateAdminResource(
        prisma,
        parsedId.data,
        parsedBody.data
      );
      res.status(200).json({ resource });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.post(
  "/resources/notes",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsed = createManualNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid manual note payload.",
      });
      return;
    }

    try {
      const resource = await createManualNote(prisma, parsed.data);
      res.status(201).json({ resource });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.post(
  "/resources/videos/refresh",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsed = refreshTopicVideosSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid video refresh payload.",
      });
      return;
    }

    try {
      const summary = await refreshTopicVideos(prisma, parsed.data);
      res.status(200).json({ summary });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

const listUsersQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

adminRouter.get(
  "/users",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsed = listUsersQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid users query.",
      });
      return;
    }

    try {
      const result = await listAdminUsers(prisma, parsed.data);
      res.status(200).json(result);
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);

adminRouter.get(
  "/users/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: "Invalid user id." });
      return;
    }

    try {
      const profile = await getAdminUserProfile(prisma, parsedId.data);
      res.status(200).json({ profile });
    } catch (err) {
      handleAdminRouteError(err, res, next);
    }
  }
);
