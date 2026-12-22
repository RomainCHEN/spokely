import type { DeepSeekResult } from "./deepseek";

export const CALL_KINDS = ["context", "annotate", "annotate-retry", "review"] as const;
export type CallKind = (typeof CALL_KINDS)[number];

export interface KindUsage {
  calls: number;
  hitTokens: number;
  missTokens: number;
}

export type UsageSummary = Record<CallKind, KindUsage>;

/** Provider usage of one annotation run, by call kind. Server-side only. */
export class UsageTally {
  private readonly byKind: UsageSummary = Object.fromEntries(
    CALL_KINDS.map((kind) => [kind, { calls: 0, hitTokens: 0, missTokens: 0 }]),
  ) as UsageSummary;

  record(kind: CallKind, usage: DeepSeekResult["usage"]): void {
    const row = this.byKind[kind];
    row.calls += 1;
    row.hitTokens += usage?.prompt_cache_hit_tokens ?? 0;
    row.missTokens += usage?.prompt_cache_miss_tokens ?? 0;
  }

  summary(): UsageSummary {
    return structuredClone(this.byKind);
  }
}

export function totalUsage(summary: UsageSummary): KindUsage {
  return CALL_KINDS.reduce(
    (sum, kind) => ({
      calls: sum.calls + summary[kind].calls,
      hitTokens: sum.hitTokens + summary[kind].hitTokens,
      missTokens: sum.missTokens + summary[kind].missTokens,
    }),
    { calls: 0, hitTokens: 0, missTokens: 0 },
  );
}

/** One log line: total and per-kind prompt-cache hit/miss tokens. */
export function formatUsage(summary: UsageSummary): string {
  const total = totalUsage(summary);
  const parts = CALL_KINDS.filter((kind) => summary[kind].calls > 0).map(
    (kind) => `${kind} ${summary[kind].calls}× hit=${summary[kind].hitTokens} miss=${summary[kind].missTokens}`,
  );
  return `calls=${total.calls} cache hit=${total.hitTokens} miss=${total.missTokens}${parts.length ? ` (${parts.join("; ")})` : ""}`;
}
