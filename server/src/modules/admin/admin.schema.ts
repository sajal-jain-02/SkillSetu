import { z } from "zod";

export const skillLevelSchema = z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
export const resourceTypeSchema = z.enum(["NOTES", "VIDEO"]);

export const editAndVerifyQuestionSchema = z
  .object({
    text: z.string().trim().min(5, "Question text is too short.").optional(),
    questionText: z.string().trim().min(5, "Question text is too short.").optional(),
    options: z
      .array(z.string().trim().min(1, "Option cannot be empty."))
      .length(4, "Exactly 4 options are required.")
      .optional(),
    correctIndex: z.number().int().min(0).max(3).optional(),
    explanation: z.string().trim().min(1, "Explanation cannot be empty.").optional(),
    status: z.enum(["ACTIVE", "VERIFIED"]).optional(),
    adminNote: z.string().trim().max(500).optional(),
  })
  .refine(
    (val) =>
      val.text !== undefined ||
      val.questionText !== undefined ||
      val.options !== undefined ||
      val.correctIndex !== undefined ||
      val.explanation !== undefined ||
      val.status !== undefined,
    { message: "At least one question field or status must be provided." }
  );

export const retireQuestionSchema = z.object({
  adminNote: z.string().trim().max(500).optional(),
});

export const rejectReportSchema = z.object({
  adminNote: z
    .string()
    .trim()
    .min(1, "adminNote is required when rejecting a report.")
    .max(500, "adminNote must be 500 characters or fewer."),
});

export const createSkillSchema = z.object({
  name: z.string().trim().min(1, "Skill name is required.").max(100),
  category: z.string().trim().min(1, "Category is required.").max(100),
  aliases: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
});

export const updateSkillSchema = z
  .object({
    name: z.string().trim().min(1, "Skill name cannot be empty.").max(100).optional(),
    category: z.string().trim().min(1, "Category cannot be empty.").max(100).optional(),
  })
  .refine((val) => val.name !== undefined || val.category !== undefined, {
    message: "At least one field (name or category) must be provided.",
  });

export const skillAliasBodySchema = z.object({
  alias: z.string().trim().min(1, "Alias is required.").max(60),
});

export const createTopicSchema = z.object({
  skillId: z.string().uuid("Invalid skillId."),
  level: skillLevelSchema,
  name: z.string().trim().min(1, "Topic name is required.").max(150),
  approved: z.boolean().optional(),
});

export const updateTopicSchema = z
  .object({
    name: z.string().trim().min(1, "Topic name cannot be empty.").max(150).optional(),
    level: skillLevelSchema.optional(),
    approved: z.boolean().optional(),
  })
  .refine(
    (val) =>
      val.name !== undefined || val.level !== undefined || val.approved !== undefined,
    { message: "At least one field (name, level, or approved) must be provided." }
  );

export const listAdminResourcesQuerySchema = z.object({
  topicId: z.string().uuid("Invalid topicId.").optional(),
  level: skillLevelSchema.optional(),
  type: resourceTypeSchema.optional(),
});

export const updateAdminResourceSchema = z
  .object({
    pinned: z.boolean().optional(),
    hidden: z.boolean().optional(),
    title: z.string().trim().min(1, "Title cannot be empty.").max(200).optional(),
    content: z.string().trim().min(1, "Content cannot be empty.").optional(),
  })
  .refine(
    (val) =>
      val.pinned !== undefined ||
      val.hidden !== undefined ||
      val.title !== undefined ||
      val.content !== undefined,
    { message: "At least one resource field must be provided." }
  );

export const createManualNoteSchema = z.object({
  topicId: z.string().uuid("Invalid topicId."),
  level: skillLevelSchema,
  title: z.string().trim().min(1, "Title is required.").max(200),
  content: z.string().trim().min(1, "Content is required."),
  pinned: z.boolean().optional(),
});

export const refreshTopicVideosSchema = z.object({
  topicId: z.string().uuid("Invalid topicId."),
  level: skillLevelSchema.optional(),
  force: z.boolean().optional(),
});
