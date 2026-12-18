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
  it("is off unless DEEPSEEK_STRICT_TOOLS=1", () => {
    vi.stubEnv("DEEPSEEK_STRICT_TOOLS", "");
    expect(strictToolsEnabled()).toBe(false);
    vi.stubEnv("DEEPSEEK_STRICT_TOOLS", "true");
    expect(strictToolsEnabled()).toBe(false);
    vi.stubEnv("DEEPSEEK_STRICT_TOOLS", "1");
    expect(strictToolsEnabled()).toBe(true);
  });
});
