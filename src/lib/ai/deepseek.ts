export type ReasoningEffort = "low" | "high";

/** A strict function the model must answer through. */
export interface StrictTool {
  type: "function";
  function: { name: string; description: string; strict: true; parameters: Record<string, unknown> };
}

export interface DeepSeekOptions {
  system: string;
  user: string;
  signal?: AbortSignal;
  /**
   * Turns thinking mode on at this effort. Omitted means thinking is disabled.
   * Thinking mode ignores `temperature`, so it is not sent then.
   */
  reasoningEffort?: ReasoningEffort;
  /** Selects the longer deep-mode budget: max_tokens, default timeout and attempts. */
  deep?: boolean;
  temperature?: number;
  timeoutMs?: number;
  /** Total attempts for this call, including the first. Defaults to 2 (non-deep) / 1 (deep). */
  attempts?: number;
  /**
   * Answer through this strict function on the beta endpoint instead of a
   * `json_object` response. The arguments come back in `toolArguments`.
   */
  tool?: StrictTool;
}

export interface DeepSeekUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  reasoning_tokens?: number;
  completion_tokens_details?: { reasoning_tokens?: number };
  /** Prompt tokens served from DeepSeek's prefix KV cache. */
  prompt_cache_hit_tokens?: number;
  prompt_cache_miss_tokens?: number;
}

export interface DeepSeekResult {
  content: string;
  /** Arguments of the strict tool call; null when a tool was requested and the model did not call it. */
  toolArguments?: string | null;
  usage?: DeepSeekUsage;
  latencyMs: number;
}

interface ApiConfig {
  key: string;
  base: string;
  model: string;
}

function apiConfig(): ApiConfig {
  const key = process.env.DEEPSEEK_API_KEY;
  const base = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(/\/$/, "");
  const model = process.env.ANNOTATION_MODEL || "deepseek-flash";
  if (!key) throw new Error("DEEPSEEK_API_KEY is not configured");
  return { key, base, model };
}

/**
 * Plans come back through DeepSeek's strict function calling (beta) by
 * default, which removes malformed-JSON responses at the source. Set
 * DEEPSEEK_STRICT_TOOLS=0 to switch every plan request back to the plain
 * `json_object` response on the standard endpoint, for example if the beta
 * API changes.
 */
export function strictToolsEnabled(): boolean {
  return process.env.DEEPSEEK_STRICT_TOOLS !== "0";
}

/** Strict tools live on the beta base URL. */
export function betaBase(base: string): string {
  return /\/beta$/.test(base) ? base : `${base}/beta`;
}

/** Appended to the user message when thinking mode cannot force the tool through `tool_choice`. */
export function toolCallInstruction(name: string): string {
  return `\n\nSubmit your answer by calling the ${name} function. Do not answer in plain text.`;
}

/** The request URL and body for one call. Pure, so the request shape is testable without a network. */
export function buildDeepSeekRequest(options: DeepSeekOptions, config: Pick<ApiConfig, "base" | "model">) {
  const thinking = options.reasoningEffort !== undefined;
  const tool = options.tool;
  // Thinking mode rejects a `tool_choice` that names a function, so it uses
  // "auto" and the user message asks for the call instead.
  const forceTool = tool !== undefined && !thinking;
  const user = tool && !forceTool ? `${options.user}${toolCallInstruction(tool.function.name)}` : options.user;
  const body: Record<string, unknown> = {
    model: config.model,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: user },
    ],
    max_tokens: options.deep ? 16000 : 6000,
  };
  if (tool) {
    body.tools = [tool];
    body.tool_choice = forceTool ? { type: "function", function: { name: tool.function.name } } : "auto";
  } else {
    body.response_format = { type: "json_object" };
  }
  if (thinking) {
    body.thinking = { type: "enabled" };
    body.reasoning_effort = options.reasoningEffort;
  } else {
    body.thinking = { type: "disabled" };
    body.temperature = options.temperature ?? 0.3;
  }
  const base = tool ? betaBase(config.base) : config.base;
  return { url: `${base}/chat/completions`, body };
}

interface ChatResponse {
  choices?: {
    message?: { content?: string | null; tool_calls?: { function?: { name?: string; arguments?: string } }[] };
    finish_reason?: string;
  }[];
  usage?: DeepSeekUsage;
}

/** Reads one chat completion. Pure, so response handling is testable without a network. */
export function readDeepSeekResponse(data: ChatResponse, tool?: StrictTool): Omit<DeepSeekResult, "latencyMs"> {
  const choice = data.choices?.[0];
  const content = choice?.message?.content ?? "";
  const usage = data.usage;
  if (tool) {
    const call = choice?.message?.tool_calls?.find((item) => item.function?.name === tool.function.name);
    return { content, toolArguments: call?.function?.arguments ?? null, usage };
  }
  if (!content.trim()) {
    throw new Error(`DeepSeek returned empty content (finish: ${choice?.finish_reason ?? "unknown"})`);
  }
  return { content, usage };
}

function timeoutSignal(ms: number, parent?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  if (!parent) return timeout;
  return AbortSignal.any([parent, timeout]);
}

export async function callDeepSeek(options: DeepSeekOptions): Promise<DeepSeekResult> {
  const config = apiConfig();
  const started = Date.now();
  const { url, body } = buildDeepSeekRequest(options, config);

  let lastError: unknown;
  const maxAttempts = options.attempts ?? (options.deep ? 1 : 2);
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.key}`,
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
      const read = readDeepSeekResponse((await response.json()) as ChatResponse, options.tool);
      return { ...read, latencyMs: Date.now() - started };
    } catch (error) {
      lastError = error;
      if (options.signal?.aborted) throw error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("DeepSeek request failed");
}
