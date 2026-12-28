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

const OPTIONAL_ENV_GROUPS: ReadonlyArray<{
  label: (typeof OPTIONAL_ENV_KEYS)[number];
  keys: readonly string[];
}> = [
  { label: "GEMINI_API_KEY", keys: ["GEMINI_API_KEY_1", "GEMINI_API_KEY"] },
  { label: "GROQ_API_KEY", keys: ["GROQ_API_KEY_1", "GROQ_API_KEY"] },
  { label: "YOUTUBE_API_KEY", keys: ["YOUTUBE_API_KEY"] },
];

export interface EnvValidationResult {
  valid: boolean;
  missingRequired: string[];
  missingOptional: string[];
}

function hasEnvValue(
  env: Record<string, string | undefined>,
  key: string
): boolean {
  const value = env[key];
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Pure validation helper for runtime environment variables.
 * Never throws at import time so offline test suites remain unaffected.
 */
export function validateEnv(
  env: Record<string, string | undefined> = process.env
): EnvValidationResult {
  const missingRequired = REQUIRED_ENV_KEYS.filter(
    (key) => !hasEnvValue(env, key)
  );
  const missingOptional = OPTIONAL_ENV_GROUPS.filter(
    (group) => !group.keys.some((key) => hasEnvValue(env, key))
  ).map((group) => group.label);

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
