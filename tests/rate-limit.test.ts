import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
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
