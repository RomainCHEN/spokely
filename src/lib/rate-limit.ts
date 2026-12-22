interface Bucket {
  requests: number;
  words: number;
  hourReset: number;
  dayReset: number;
}

const buckets = new Map<string, Bucket>();
let globalWordCount = 0;
let globalTtsCount = 0;
let globalDayReset = nextUtcMidnight();

const HOUR = 60 * 60 * 1000;
const MAX_BUCKETS = 5000;

function capBuckets<K, V>(map: Map<K, V>, max = MAX_BUCKETS): void {
  while (map.size > max) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

function nextUtcMidnight(): number {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
}

function numberFromEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function resetDailyCounters(now: number): void {
  if (now < globalDayReset) return;
  globalWordCount = 0;
  globalTtsCount = 0;
  globalDayReset = nextUtcMidnight();
  for (const [key, bucket] of buckets) {
    if (now >= bucket.dayReset) buckets.delete(key);
  }
}

export interface RateLimitResult {
  ok: boolean;
  reason?: "rate" | "words" | "budget";
  retryAfter?: number;
}

function bucketFor(ip: string, now: number): Bucket {
  let bucket = buckets.get(ip);
  if (!bucket || now >= bucket.dayReset) {
    bucket = { requests: 0, words: 0, hourReset: now + HOUR, dayReset: nextUtcMidnight() };
    buckets.set(ip, bucket);
  }
  if (now >= bucket.hourReset) {
    bucket.requests = 0;
    bucket.hourReset = now + HOUR;
  }
  return bucket;
}

function pruneBuckets(now: number): void {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, value] of buckets) {
    if (now >= value.dayReset) buckets.delete(key);
  }
  while (buckets.size > MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (!oldest) break;
    buckets.delete(oldest);
  }
}

/**
 * Step one of an annotation request: the per-IP hourly request cap. It runs
 * for every request, including ones answered from the result cache, and
 * counts the request when it passes.
 */
export function checkRequestRate(ip: string): RateLimitResult {
  const now = Date.now();
  resetDailyCounters(now);
  const bucket = bucketFor(ip, now);
  const maxRequests = numberFromEnv("RATE_LIMIT_REQUESTS_PER_HOUR", 40);
  if (bucket.requests >= maxRequests) {
    return { ok: false, reason: "rate", retryAfter: Math.ceil((bucket.hourReset - now) / 1000) };
  }
  bucket.requests += 1;
  pruneBuckets(now);
  return { ok: true };
}

/**
 * Step two, only once the request will call DeepSeek: charge its words to the
 * per-IP daily word cap and the shared daily word budget. Both exist to bound
 * provider cost, so a result served from cache is never charged.
 */
export function chargeWords(ip: string, words: number): RateLimitResult {
  const now = Date.now();
  resetDailyCounters(now);

  const budget = numberFromEnv("DAILY_WORD_BUDGET", 60_000);
  if (globalWordCount + words > budget) {
    return { ok: false, reason: "budget", retryAfter: Math.ceil((globalDayReset - now) / 1000) };
  }

  const bucket = bucketFor(ip, now);
  const maxWords = numberFromEnv("RATE_LIMIT_WORDS_PER_DAY", 20_000);
  if (bucket.words + words > maxWords) {
    return { ok: false, reason: "words", retryAfter: Math.ceil((bucket.dayReset - now) / 1000) };
  }

  bucket.words += words;
  globalWordCount += words;
  pruneBuckets(now);
  return { ok: true };
}

export function clientIp(headers: Headers): string {
  // Per-IP throttling is only as strong as the header below is trustworthy.
  // `x-vercel-forwarded-for` is set by Vercel's own edge network and cannot
  // be forged by a client there. Off Vercel, `x-real-ip`/`x-forwarded-for`
  // are client-controllable unless the reverse proxy strips them before
  // adding its own -- see the README's "Self-hosting behind your own
  // reverse proxy" note. The shared daily word budget in `chargeWords`
  // does not depend on IP and still holds even if a client spoofs this.
  // Prefer headers set by the platform over a client-supplied XFF.
  const vercel = headers.get("x-vercel-forwarded-for");
  if (vercel) return vercel.split(",")[0].trim();
  const real = headers.get("x-real-ip");
  if (real) return real.trim();
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "local";
}

const ttsBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkTtsRate(
  ip: string,
  units = 1,
): { ok: boolean; retryAfter?: number; reason?: "rate" | "budget" } {
  const now = Date.now();
  resetDailyCounters(now);

  const weight = Math.max(1, Math.ceil(units));
  const budget = numberFromEnv("DAILY_TTS_BUDGET", 2000);
  if (globalTtsCount + weight > budget) {
    return { ok: false, reason: "budget", retryAfter: Math.ceil((globalDayReset - now) / 1000) };
  }

  const limit = numberFromEnv("TTS_REQUESTS_PER_HOUR", 240);
  let bucket = ttsBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + HOUR };
    ttsBuckets.set(ip, bucket);
  }
  if (bucket.count + weight > limit) {
    return { ok: false, reason: "rate", retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  bucket.count += weight;
  globalTtsCount += weight;
  capBuckets(ttsBuckets);
  return { ok: true };
}

/**
 * Settles a TTS request's charge once its real provider usage is known.
 * `checkTtsRate` reserves 1 unit before synthesis starts; this adds the
 * difference (positive when verification and retries used more calls,
 * negative to refund a reservation that cost nothing). It never rejects,
 * so a request already under way can push the counters past their limits;
 * the next `checkTtsRate` then refuses. Counters never go below zero.
 */
export function adjustTtsUsage(ip: string, delta: number): void {
  if (!Number.isFinite(delta) || delta === 0) return;
  const now = Date.now();
  resetDailyCounters(now);
  const change = Math.trunc(delta);
  globalTtsCount = Math.max(0, globalTtsCount + change);
  const bucket = ttsBuckets.get(ip);
  if (bucket && now < bucket.resetAt) {
    bucket.count = Math.max(0, bucket.count + change);
  } else if (change > 0) {
    ttsBuckets.set(ip, { count: change, resetAt: now + HOUR });
    capBuckets(ttsBuckets);
  }
}
