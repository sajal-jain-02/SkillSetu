import { z } from "zod";

export const ExtractedSkillEntrySchema = z.object({
  name: z.string().trim().min(1),
  suggestedLevel: z
    .enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"])
    .default("INTERMEDIATE"),
});

export const JdExtractionResponseSchema = z.object({
  roleTitle: z.string().trim().min(2).max(120),
  whatTheyAsk: z.string().trim().min(10).max(1200),
  needs: z.array(z.string().trim().min(3)).min(1).max(8),
  prepPlan: z.array(z.string().trim().min(3)).min(1).max(8),
  skills: z.array(ExtractedSkillEntrySchema).min(1).max(12),
});

export const ResumeExtractionResponseSchema = z.object({
  profileSummary: z.string().trim().min(10).max(1200),
  needs: z.array(z.string().trim().min(3)).min(1).max(8),
  prepPlan: z.array(z.string().trim().min(3)).min(1).max(8),
  skills: z.array(ExtractedSkillEntrySchema).min(1).max(12),
});

export type JdExtractionResponse = z.infer<typeof JdExtractionResponseSchema>;
export type ResumeExtractionResponse = z.infer<
  typeof ResumeExtractionResponseSchema
>;
