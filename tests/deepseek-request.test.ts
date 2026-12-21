import { afterEach, describe, expect, it, vi } from "vitest";
import {
  betaBase,
  buildDeepSeekRequest,
  readDeepSeekResponse,
  strictToolsEnabled,
  toolCallInstruction,
  type DeepSeekOptions,
} from "@/lib/ai/deepseek";
import { PLAN_TOOL } from "@/lib/score/schema";

const config = { base: "https://api.deepseek.com", model: "deepseek-flash" };
const base: DeepSeekOptions = { system: "S", user: "U", temperature: 0.1 };

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("buildDeepSeekRequest", () => {
  it("json_object path: no thinking, temperature sent, plain base URL", () => {
    const { url, body } = buildDeepSeekRequest(base, config);
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.temperature).toBe(0.1);
    expect(body.max_tokens).toBe(6000);
    expect(body).not.toHaveProperty("tools");
    expect(body).not.toHaveProperty("reasoning_effort");
  });

  it("thinking mode drops temperature and sends the effort", () => {
    const { body } = buildDeepSeekRequest({ ...base, deep: true, reasoningEffort: "low" }, config);
    expect(body).not.toHaveProperty("temperature");
    expect(body.thinking).toEqual({ type: "enabled" });
    expect(body.reasoning_effort).toBe("low");
    expect(body.max_tokens).toBe(16000);

    const high = buildDeepSeekRequest({ ...base, reasoningEffort: "high" }, config).body;
    expect(high).not.toHaveProperty("temperature");
    expect(high.reasoning_effort).toBe("high");
  });

  it("strict tool path without thinking: beta URL, forced tool_choice, no response_format", () => {
    const { url, body } = buildDeepSeekRequest({ ...base, tool: PLAN_TOOL }, config);
    expect(url).toBe("https://api.deepseek.com/beta/chat/completions");
    expect(body.tools).toEqual([PLAN_TOOL]);
    expect(body.tool_choice).toEqual({ type: "function", function: { name: "submit_plan" } });
    expect(body).not.toHaveProperty("response_format");
    expect(body.temperature).toBe(0.1);
    expect((body.messages as { content: string }[])[1].content).toBe("U");
  });

  it("strict tool path with thinking: tool_choice auto and an instruction appended to the user message", () => {
    const { body } = buildDeepSeekRequest({ ...base, tool: PLAN_TOOL, deep: true, reasoningEffort: "low" }, config);
    expect(body.tool_choice).toBe("auto");
    expect(body).not.toHaveProperty("temperature");
    const messages = body.messages as { content: string }[];
    expect(messages[0].content).toBe("S");
    expect(messages[1].content).toBe(`U${toolCallInstruction("submit_plan")}`);
  });

  it("does not double the beta suffix", () => {
    expect(betaBase("https://api.deepseek.com/beta")).toBe("https://api.deepseek.com/beta");
    expect(betaBase("https://api.deepseek.com")).toBe("https://api.deepseek.com/beta");
  });
});

describe("readDeepSeekResponse", () => {
  const usage = { prompt_tokens: 10, prompt_cache_hit_tokens: 8, prompt_cache_miss_tokens: 2 };

  it("returns content and cache usage", () => {
    const read = readDeepSeekResponse({ choices: [{ message: { content: "{}" } }], usage });
    expect(read).toEqual({ content: "{}", usage });
  });

  it("rejects empty content on the json_object path", () => {
    expect(() => readDeepSeekResponse({ choices: [{ message: { content: " " }, finish_reason: "length" }] })).toThrow(
      /empty content \(finish: length\)/,
    );
  });

  it("returns the named tool's arguments, or null when the model did not call it", () => {
    const called = readDeepSeekResponse(
      {
        choices: [{ message: { content: null, tool_calls: [{ function: { name: "submit_plan", arguments: '{"groups":[]}' } }] } }],
        usage,
      },
      PLAN_TOOL,
    );
    expect(called.toolArguments).toBe('{"groups":[]}');
    expect(called.usage).toEqual(usage);
    const skipped = readDeepSeekResponse({ choices: [{ message: { content: "plain text" } }] }, PLAN_TOOL);
    expect(skipped.toolArguments).toBeNull();
  });
});

describe("strictToolsEnabled", () => {
  it("is off by default and on only with DEEPSEEK_STRICT_TOOLS=1", () => {
    vi.stubEnv("DEEPSEEK_STRICT_TOOLS", undefined);
    expect(strictToolsEnabled()).toBe(false);
    vi.stubEnv("DEEPSEEK_STRICT_TOOLS", "");
    expect(strictToolsEnabled()).toBe(false);
    vi.stubEnv("DEEPSEEK_STRICT_TOOLS", "0");
    expect(strictToolsEnabled()).toBe(false);
    vi.stubEnv("DEEPSEEK_STRICT_TOOLS", "1");
    expect(strictToolsEnabled()).toBe(true);
  });
});

describe("where thinking mode is used", () => {
  it("the whole-script context call thinks at low effort in deep mode only, with the 15 s timeout", async () => {
    const { contextCallOptions } = await import("@/lib/score/context");
    const deepOptions = contextCallOptions("Hello there.", "clear", "us", true);
    expect(deepOptions.timeoutMs).toBe(15_000);
    const deep = buildDeepSeekRequest(deepOptions, config).body;
    expect(deep.thinking).toEqual({ type: "enabled" });
    expect(deep.reasoning_effort).toBe("low");
    expect(deep).not.toHaveProperty("temperature");
    expect(deep.max_tokens).toBe(16000);

    const fastOptions = contextCallOptions("Hello there.", "clear", "us", false);
    expect(fastOptions.timeoutMs).toBe(15_000);
    const fast = buildDeepSeekRequest(fastOptions, config).body;
    expect(fast.thinking).toEqual({ type: "disabled" });
    expect(fast).not.toHaveProperty("reasoning_effort");
    expect(fast.temperature).toBe(0.2);
    expect(fast.max_tokens).toBe(6000);
  });

  it("drops temperature even if a caller passes one with thinking on", () => {
    const { body } = buildDeepSeekRequest({ ...base, temperature: 0.9, reasoningEffort: "high" }, config);
    expect(body).not.toHaveProperty("temperature");
  });
});
