import type { ZodType } from "zod";
import { AI_CONFIG } from "../../../config/ai";
import { cleanJsonOutput } from "./ai.schema";
import {
  callProviderJson,
  ProviderCallError,
  resolveProviderSlots,
  type FetchLike,
} from "./ai-provider.service";
import type {
  AiInvocationResult,
  AiProviderName,
  AiStore,
  AiTaskKind,
  ProviderSlot,
} from "./ai.types";

const slotCooldowns = new Map<string, number>();

function slotId(slot: Pick<ProviderSlot, "provider" | "keyIndex">): string {
  return `${slot.provider}:${slot.keyIndex}`;
}

function isSlotOnCooldown(slot: ProviderSlot, nowMs: number): boolean {
  const id = slotId(slot);
  const until = slotCooldowns.get(id);
  if (until === undefined) return false;
  if (nowMs >= until) {
    slotCooldowns.delete(id);
    return false;
  }
  return true;
}

function recordSlotFailureCooldown(
  slot: ProviderSlot,
  err: unknown,
  nowMs: number
): void {
  if (!(err instanceof ProviderCallError)) return;

  if (err.status === 429) {
    const isDailyLimit =
      /tokens per day|requests per day|per_day|rpd|tpd|quota.*day|daily/i.test(
        err.message
      );
    const isShortWindow =
      !isDailyLimit &&
      err.retryAfterMs !== undefined &&
      err.retryAfterMs > 0 &&
      err.retryAfterMs < 300_000;

    const durationMs = isShortWindow
      ? Math.max(err.retryAfterMs!, 5_000)
      : Math.max(err.retryAfterMs ?? 0, AI_CONFIG.COOLDOWN.quotaExceededMs);
    slotCooldowns.set(slotId(slot), nowMs + durationMs);
  } else if (err.status === 401 || err.status === 403) {
    slotCooldowns.set(slotId(slot), nowMs + AI_CONFIG.COOLDOWN.authErrorMs);
  }
}

export function resetSlotCooldowns(): void {
  slotCooldowns.clear();
}

export function getActiveSlotCooldowns(
  nowMs: number = Date.now()
): Record<string, number> {
  const active: Record<string, number> = {};
  for (const [id, until] of slotCooldowns.entries()) {
    if (until > nowMs) {
      active[id] = until;
    } else {
      slotCooldowns.delete(id);
    }
  }
  return active;
}

export interface InvokeStructuredOptions<T> {
  store: Pick<AiStore, "aiLog">;
  task: AiTaskKind;
  endpoint: string;
  promptVersion: string;
  systemPrompt: string;
  userPrompt: string;
  schema: ZodType<T>;
  preferDifferentFrom?: AiProviderName;
  env?: NodeJS.ProcessEnv;
  fetchFn?: FetchLike;
  nowFn?: () => number;
}

async function logAttempt(
  store: Pick<AiStore, "aiLog">,
  input: {
    provider: string;
    keyIndex: number;
    model: string;
    promptVersion: string;
    endpoint: string;
    latencyMs: number;
    success: boolean;
    errorDetails?: string;
  }
): Promise<void> {
  try {
    await store.aiLog.create({ data: input });
  } catch {
    // Telemetry failures must never break app flows
  }
}

/**
 * Executes structured JSON AI calls across configured provider slots
 * (task-preferred failover across up to 3 Groq + 3 Gemini keys),
 * with `cleanJsonOutput` fallback, 1 structural validation retry, and `AiLog` telemetry.
 * Returns `null` gracefully when offline or all providers fail.
 */
export async function invokeStructuredAi<T>(
  options: InvokeStructuredOptions<T>
): Promise<AiInvocationResult<T> | null> {
  const nowMs = (options.nowFn ?? Date.now)();
  const slots = resolveProviderSlots(
    options.task,
    options.env ?? process.env,
    options.preferDifferentFrom
  ).filter((slot) => !isSlotOnCooldown(slot, nowMs));

  if (slots.length === 0) {
    return null;
  }

  for (const slot of slots) {
    let lastError = "Unknown error";

    // Allow up to 1 retry on structural/JSON validation failure per slot (§C3)
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const startedAt = Date.now();
      const promptSuffix =
        attempt === 1
          ? "\n\nIMPORTANT: Return strictly valid JSON matching the exact schema keys with no extra text."
          : "";

      try {
        const rawText = await callProviderJson(
          slot,
          options.systemPrompt,
          `${options.userPrompt}${promptSuffix}`,
          options.fetchFn ?? fetch
        );

        const cleaned = cleanJsonOutput(rawText);
        const parsedJson = JSON.parse(cleaned);
        const validated = options.schema.safeParse(parsedJson);

        if (!validated.success) {
          lastError = `Zod validation failed: ${validated.error.issues[0]?.message ?? "invalid structure"}`;
          await logAttempt(options.store, {
            provider: slot.provider,
            keyIndex: slot.keyIndex,
            model: slot.model,
            promptVersion: options.promptVersion,
            endpoint: options.endpoint,
            latencyMs: Date.now() - startedAt,
            success: false,
            errorDetails: lastError.slice(0, 400),
          });
          continue; // Retry once on structural failure
        }

        await logAttempt(options.store, {
          provider: slot.provider,
          keyIndex: slot.keyIndex,
          model: slot.model,
          promptVersion: options.promptVersion,
          endpoint: options.endpoint,
          latencyMs: Date.now() - startedAt,
          success: true,
        });

        return {
          data: validated.data,
          provider: slot.provider,
          keyIndex: slot.keyIndex,
          model: slot.model,
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        recordSlotFailureCooldown(slot, err, (options.nowFn ?? Date.now)());
        await logAttempt(options.store, {
          provider: slot.provider,
          keyIndex: slot.keyIndex,
          model: slot.model,
          promptVersion: options.promptVersion,
          endpoint: options.endpoint,
          latencyMs: Date.now() - startedAt,
          success: false,
          errorDetails: lastError.slice(0, 400),
        });

        // Network/HTTP errors (429, 5xx, timeout) immediately fail over to next key/provider
        if (!(err instanceof SyntaxError)) {
          break;
        }
      }
    }
  }

  return null;
}
