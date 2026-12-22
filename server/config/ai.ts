/**
 * Centralized AI provider and model configuration (§C4).
 * All provider/model identifiers live here rather than inside business logic.
 */
export const AI_CONFIG = {
  PROVIDERS: {
    GROQ: {
      name: "groq" as const,
      model: "openai/gpt-oss-20b",
      timeoutMs: 15_000,
    },
    GEMINI: {
      name: "gemini" as const,
      model: "gemini-flash-latest",
      timeoutMs: 20_000,
    },
  },
  SOLVE_CHECK: {
    preferDifferentProvider: true,
  },
  COOLDOWN: {
    quotaExceededMs: 5 * 60 * 60 * 1000, // 5 hours on HTTP 429
    authErrorMs: 24 * 60 * 60 * 1000, // 24 hours on HTTP 401/403
  },
} as const;
