import { z } from "zod";

export const reportReasonSchema = z.enum([
  "WRONG_ANSWER",
  "UNCLEAR",
  "WRONG_TOPIC",
  "OTHER",
]);

export const submitReportSchema = z.object({
  assessmentId: z.string().uuid("Invalid assessmentId."),
  reason: reportReasonSchema,
  comment: z
    .string()
    .trim()
    .min(1, "Comment is required.")
    .max(1000, "Comment must be 1000 characters or fewer."),
});

export type SubmitReportSchemaInput = z.infer<typeof submitReportSchema>;
