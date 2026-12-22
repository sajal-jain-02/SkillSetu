export const REQUIRED_ENV_KEYS = [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_JWT_SECRET",
] as const;

export const OPTIONAL_ENV_KEYS = [
  "GEMINI_API_KEY",
  "GROQ_API_KEY",
  "YOUTUBE_API_KEY",
] as const;

export interface EnvValidationResult {
  valid: boolean;
  missingRequired: string[];
  missingOptional: string[];
}

/**
 * Pure validation helper for runtime environment variables.
 * Never throws at import time so offline test suites remain unaffected.
 */
export function validateEnv(
  env: Record<string, string | undefined> = process.env
): EnvValidationResult {
  const missingRequired = REQUIRED_ENV_KEYS.filter(
    (key) => !env[key] || env[key]!.trim() === ""
  );
  const missingOptional = OPTIONAL_ENV_KEYS.filter(
    (key) => !env[key] || env[key]!.trim() === ""
  );

  return {
    valid: missingRequired.length === 0,
    missingRequired: [...missingRequired],
    missingOptional: [...missingOptional],
  };
}

/**
 * Startup-only environment check invoked inside `if (require.main === module)`.
 * Warns on missing optional AI/YouTube keys and throws if required keys are missing.
 */
export function assertStartupEnv(
  env: Record<string, string | undefined> = process.env
): EnvValidationResult {
  const result = validateEnv(env);

  if (result.missingOptional.length > 0) {
    console.warn(
      `[env] Optional keys not set (offline/fallback mode active): ${result.missingOptional.join(", ")}`
    );
  }

  if (!result.valid) {
    throw new Error(
      `Missing required environment variable(s): ${result.missingRequired.join(", ")}`
    );
  }

  return result;
}
