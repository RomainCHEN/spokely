import { describe, expect, it } from "vitest";
import { formatUsage, totalUsage, UsageTally } from "@/lib/ai/usage";

describe("UsageTally", () => {
  it("sums calls and prompt-cache tokens by kind", () => {
    const tally = new UsageTally();
    tally.record("context", { prompt_cache_hit_tokens: 0, prompt_cache_miss_tokens: 900 });
    tally.record("annotate", { prompt_cache_hit_tokens: 3200, prompt_cache_miss_tokens: 400 });
    tally.record("annotate", { prompt_cache_hit_tokens: 3300, prompt_cache_miss_tokens: 300 });
    tally.record("review", undefined);
    const summary = tally.summary();
    expect(summary.annotate).toEqual({ calls: 2, hitTokens: 6500, missTokens: 700 });
    expect(summary.review).toEqual({ calls: 1, hitTokens: 0, missTokens: 0 });
    expect(totalUsage(summary)).toEqual({ calls: 4, hitTokens: 6500, missTokens: 1600 });
    expect(formatUsage(summary)).toBe(
      "calls=4 cache hit=6500 miss=1600 (context 1× hit=0 miss=900; annotate 2× hit=6500 miss=700; review 1× hit=0 miss=0)",
    );
  });
});
