import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("annotation limits in two steps", () => {
  it("checkRequestRate caps requests per IP per hour without touching the word budget", async () => {
    vi.stubEnv("RATE_LIMIT_REQUESTS_PER_HOUR", "2");
    vi.stubEnv("DAILY_WORD_BUDGET", "10");
    const { chargeWords, checkRequestRate } = await import("@/lib/rate-limit");

    // Two cached replays: rate-limited, never charged.
    expect(checkRequestRate("ip").ok).toBe(true);
    expect(checkRequestRate("ip").ok).toBe(true);
    const third = checkRequestRate("ip");
    expect(third.ok).toBe(false);
    expect(third.reason).toBe("rate");
    expect(third.retryAfter).toBeGreaterThan(0);
    expect(checkRequestRate("other-ip").ok).toBe(true);
    // The whole budget is still there for a request that calls DeepSeek.
    expect(chargeWords("other-ip", 10).ok).toBe(true);
  });

  it("chargeWords spends the shared daily budget and the per-IP word cap", async () => {
    vi.stubEnv("RATE_LIMIT_REQUESTS_PER_HOUR", "1");
    vi.stubEnv("DAILY_WORD_BUDGET", "100");
    vi.stubEnv("RATE_LIMIT_WORDS_PER_DAY", "60");
    const { chargeWords } = await import("@/lib/rate-limit");

    expect(chargeWords("ip-a", 50).ok).toBe(true);
    const capped = chargeWords("ip-a", 20);
    expect(capped.ok).toBe(false);
    expect(capped.reason).toBe("words");
    expect(chargeWords("ip-b", 50).ok).toBe(true);
    const spent = chargeWords("ip-c", 1);
    expect(spent.ok).toBe(false);
    expect(spent.reason).toBe("budget");
    // Charging words is not a request: the hourly request cap of 1 is untouched.
    const { checkRequestRate } = await import("@/lib/rate-limit");
    expect(checkRequestRate("ip-a").ok).toBe(true);
    expect(checkRequestRate("ip-a").ok).toBe(false);
  });
});

describe("checkTtsRate", () => {
  it("enforces a global daily budget across IPs", async () => {
    vi.stubEnv("DAILY_TTS_BUDGET", "2");
    vi.stubEnv("TTS_REQUESTS_PER_HOUR", "100");
    const { checkTtsRate } = await import("@/lib/rate-limit");

    expect(checkTtsRate("ip-a").ok).toBe(true);
    expect(checkTtsRate("ip-b").ok).toBe(true);
    const third = checkTtsRate("ip-c");
    expect(third.ok).toBe(false);
    expect(third.reason).toBe("budget");
    expect(third.retryAfter).toBeGreaterThan(0);
  });

  it("charges real usage after the fact and refuses the next request once over", async () => {
    vi.stubEnv("DAILY_TTS_BUDGET", "5");
    vi.stubEnv("TTS_REQUESTS_PER_HOUR", "100");
    const { adjustTtsUsage, checkTtsRate } = await import("@/lib/rate-limit");

    // A request reserves 1, then used 1 synthesis + 1 recognition call.
    expect(checkTtsRate("ip-a").ok).toBe(true);
    adjustTtsUsage("ip-a", 2 - 1);
    // A worst-case request: 3 synthesis + 3 recognition calls.
    expect(checkTtsRate("ip-b").ok).toBe(true);
    adjustTtsUsage("ip-b", 6 - 1);
    // 2 + 6 = 8 units used against a budget of 5: nothing new may start.
    const next = checkTtsRate("ip-c");
    expect(next.ok).toBe(false);
    expect(next.reason).toBe("budget");
  });

  it("refunds a reservation that ended up costing nothing", async () => {
    vi.stubEnv("DAILY_TTS_BUDGET", "1");
    vi.stubEnv("TTS_REQUESTS_PER_HOUR", "100");
    const { adjustTtsUsage, checkTtsRate } = await import("@/lib/rate-limit");

    expect(checkTtsRate("ip").ok).toBe(true);
    adjustTtsUsage("ip", -1);
    expect(checkTtsRate("ip").ok).toBe(true);
    expect(checkTtsRate("ip").ok).toBe(false);
  });

  it("applies real usage to the per-IP hourly cap too", async () => {
    vi.stubEnv("DAILY_TTS_BUDGET", "100");
    vi.stubEnv("TTS_REQUESTS_PER_HOUR", "4");
    const { adjustTtsUsage, checkTtsRate } = await import("@/lib/rate-limit");

    expect(checkTtsRate("ip").ok).toBe(true);
    adjustTtsUsage("ip", 3);
    const next = checkTtsRate("ip");
    expect(next.ok).toBe(false);
    expect(next.reason).toBe("rate");
    expect(checkTtsRate("other-ip").ok).toBe(true);
  });

  it("keeps the per-IP hourly cap distinct from the global budget", async () => {
    vi.stubEnv("DAILY_TTS_BUDGET", "100");
    vi.stubEnv("TTS_REQUESTS_PER_HOUR", "1");
    const { checkTtsRate } = await import("@/lib/rate-limit");

    expect(checkTtsRate("ip").ok).toBe(true);
    const second = checkTtsRate("ip");
    expect(second.ok).toBe(false);
    expect(second.reason).toBe("rate");
  });
});
