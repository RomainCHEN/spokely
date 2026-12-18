export interface DeepSeekOptions {
  system: string;
  user: string;
  signal?: AbortSignal;
  deep?: boolean;
  temperature?: number;
  timeoutMs?: number;
  /** Total attempts for this call, including the first. Defaults to 2 (non-deep) / 1 (deep). */
  attempts?: number;
}

export interface DeepSeekResult {
  content: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    reasoning_tokens?: number;
    /** Prompt tokens served from DeepSeek's prefix KV cache. */
    prompt_cache_hit_tokens?: number;
    prompt_cache_miss_tokens?: number;
  };
  latencyMs: number;
}

function apiConfig() {
  const key = process.env.DEEPSEEK_API_KEY;
  const base = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(/\/$/, "");
  const model = process.env.ANNOTATION_MODEL || "deepseek-flash";
  if (!key) throw new Error("DEEPSEEK_API_KEY is not configured");
  return { key, base, model };
}

function timeoutSignal(ms: number, parent?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  if (!parent) return timeout;
  return AbortSignal.any([parent, timeout]);
}

export async function callDeepSeek(options: DeepSeekOptions): Promise<DeepSeekResult> {
  const { key, base, model } = apiConfig();
  const started = Date.now();
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
    response_format: { type: "json_object" },
    temperature: options.temperature ?? 0.3,
    max_tokens: options.deep ? 16000 : 6000,
  };
  if (options.deep) {
    body.reasoning_effort = "low";
  } else {
    body.thinking = { type: "disabled" };
  }

  let lastError: unknown;
  const maxAttempts = options.attempts ?? (options.deep ? 1 : 2);
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const response = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: timeoutSignal(options.timeoutMs ?? (options.deep ? 45000 : 20000), options.signal),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        const error = new Error(`DeepSeek ${response.status}: ${detail.slice(0, 300)}`);
        if (response.status === 429 || response.status >= 500) {
          lastError = error;
          await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
          continue;
        }
        throw error;
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: string }; finish_reason?: string }[];
        usage?: Record<string, unknown>;
      };
      const choice = data.choices?.[0];
      const content = choice?.message?.content ?? "";
      if (!content.trim()) {
        throw new Error(`DeepSeek returned empty content (finish: ${choice?.finish_reason ?? "unknown"})`);
      }
      const usage = data.usage as DeepSeekResult["usage"];
      return { content, usage, latencyMs: Date.now() - started };
    } catch (error) {
      lastError = error;
      if (options.signal?.aborted) throw error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("DeepSeek request failed");
}
