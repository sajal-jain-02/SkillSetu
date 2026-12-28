import { AI_CONFIG } from "../../../config/ai";
import type { AiTaskKind, ProviderSlot } from "./ai.types";

export class ProviderCallError extends Error {
  readonly status?: number;
  readonly retryAfterMs?: number;
  constructor(message: string, status?: number, retryAfterMs?: number) {
    super(message);
    this.name = "ProviderCallError";
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

function parseResetHeaderDurationMs(raw: string | null | undefined): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  const asSeconds = Number(trimmed);
  if (Number.isFinite(asSeconds) && asSeconds > 0) {
    return Math.ceil(asSeconds * 1000);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs) && dateMs > Date.now()) {
    return dateMs - Date.now();
  }
  // Parse formats like "12s", "1m5.2s", "450ms"
  const match = /^(?:(\d+(?:\.\d+)?)m)?(?:(\d+(?:\.\d+)?)s)?(?:(\d+(?:\.\d+)?)ms)?$/i.exec(
    trimmed
  );
  if (match && (match[1] || match[2] || match[3])) {
    const mins = Number(match[1] ?? 0);
    const secs = Number(match[2] ?? 0);
    const ms = Number(match[3] ?? 0);
    const total = mins * 60_000 + secs * 1000 + ms;
    if (total > 0) return Math.ceil(total);
  }
  return undefined;
}

function parseRetryAfterMs(response: Response): number | undefined {
  return (
    parseResetHeaderDurationMs(response.headers?.get?.("retry-after")) ??
    parseResetHeaderDurationMs(response.headers?.get?.("x-ratelimit-reset-tokens")) ??
    parseResetHeaderDurationMs(response.headers?.get?.("x-ratelimit-reset-requests"))
  );
}

export type FetchLike = typeof fetch;

function readKey(env: NodeJS.ProcessEnv, name: string): string {
  return (env[name] ?? "").trim();
}

/**
 * Builds ordered failover slots from `.env` (up to 3 Groq + up to 3 Gemini keys).
 * Unconfigured/empty keys are cleanly omitted so the server runs safely offline.
 */
export function resolveProviderSlots(
  task: AiTaskKind,
  env: NodeJS.ProcessEnv = process.env,
  preferDifferentFrom?: "groq" | "gemini"
): ProviderSlot[] {
  const groqKeys = [
    readKey(env, "GROQ_API_KEY_1") || readKey(env, "GROQ_API_KEY"),
    readKey(env, "GROQ_API_KEY_2"),
    readKey(env, "GROQ_API_KEY_3"),
  ];
  const groqSlots: ProviderSlot[] = [];
  groqKeys.forEach((apiKey, idx) => {
    if (apiKey) {
      groqSlots.push({
        provider: "groq",
        keyIndex: idx + 1,
        apiKey,
        model: AI_CONFIG.PROVIDERS.GROQ.model,
        timeoutMs: AI_CONFIG.PROVIDERS.GROQ.timeoutMs,
      });
    }
  });

  const geminiKeys = [
    readKey(env, "GEMINI_API_KEY_1") || readKey(env, "GEMINI_API_KEY"),
    readKey(env, "GEMINI_API_KEY_2"),
    readKey(env, "GEMINI_API_KEY_3"),
  ];
  const geminiSlots: ProviderSlot[] = [];
  geminiKeys.forEach((apiKey, idx) => {
    if (apiKey) {
      geminiSlots.push({
        provider: "gemini",
        keyIndex: idx + 1,
        apiKey,
        model: AI_CONFIG.PROVIDERS.GEMINI.model,
        timeoutMs: AI_CONFIG.PROVIDERS.GEMINI.timeoutMs,
      });
    }
  });

  if (preferDifferentFrom === "groq") {
    return [...geminiSlots, ...groqSlots];
  }
  if (preferDifferentFrom === "gemini") {
    return [...groqSlots, ...geminiSlots];
  }

  // Task-preferred routing:
  // - Question generation/refills prefer Groq first
  // - Solve check & Study notes prefer Gemini first
  if (task === "questions") {
    return [...groqSlots, ...geminiSlots];
  }
  return [...geminiSlots, ...groqSlots];
}

/**
 * Calls Groq or Gemini JSON-mode REST API using native `fetch` + `AbortController`.
 */
export async function callProviderJson(
  slot: ProviderSlot,
  systemPrompt: string,
  userPrompt: string,
  fetchFn: FetchLike = fetch
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), slot.timeoutMs);

  try {
    if (slot.provider === "groq") {
      const response = await fetchFn(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${slot.apiKey}`,
          },
          body: JSON.stringify({
            model: slot.model,
            temperature: 0.3,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const bodyText = await response.text?.().catch(() => "") ?? "";
        const snippet = bodyText.replace(/\s+/g, " ").trim().slice(0, 180);
        throw new ProviderCallError(
          `Groq HTTP ${response.status}${snippet ? `: ${snippet}` : ""}`,
          response.status,
          parseRetryAfterMs(response)
        );
      }

      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (!content) {
        throw new ProviderCallError("Groq returned empty content");
      }
      return content;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      slot.model
    )}:generateContent`;

    const response = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": slot.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const bodyText = await response.text?.().catch(() => "") ?? "";
      const snippet = bodyText.replace(/\s+/g, " ").trim().slice(0, 180);
      throw new ProviderCallError(
        `Gemini HTTP ${response.status}${snippet ? `: ${snippet}` : ""}`,
        response.status,
        parseRetryAfterMs(response)
      );
    }

    const json = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new ProviderCallError("Gemini returned empty content");
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}
