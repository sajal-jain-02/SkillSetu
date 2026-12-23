import { z } from "zod";

export const GeneratedQuestionItemSchema = z.object({
  text: z.string().trim().min(12),
  options: z.array(z.string().trim().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(10),
  difficulty: z.string().trim().optional(),
});

export const QuestionsResponseSchema = z.object({
  questions: z.array(GeneratedQuestionItemSchema).min(1).max(12),
});

export const SolveCheckResponseSchema = z.object({
  selectedIndex: z.number().int().min(0).max(3),
  isAmbiguous: z.boolean(),
  reasoning: z.string().trim().min(5),
});

export const StudyNotesResponseSchema = z.object({
  title: z.string().trim().min(3),
  summary: z.string().trim().min(15),
  keyConcepts: z.array(z.string().trim().min(3)).min(2).max(6),
  commonIssues: z.array(z.string().trim().min(3)).min(1).max(4),
  focusSuggestions: z.array(z.string().trim().min(3)).min(1).max(4),
  practicalExamples: z.array(z.string().trim().min(5)).min(1).max(3),
});

export type QuestionsResponse = z.infer<typeof QuestionsResponseSchema>;
export type SolveCheckResponse = z.infer<typeof SolveCheckResponseSchema>;
export type StudyNotesResponse = z.infer<typeof StudyNotesResponseSchema>;

/**
 * Strips markdown code fences (e.g., ```json ... ```) and trims whitespace
 * before JSON.parse (§C3 fallback).
 */
export function cleanJsonOutput(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenced) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}
