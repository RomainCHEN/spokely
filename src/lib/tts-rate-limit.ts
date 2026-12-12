/**
 * The notice for a rate-limited voice request: the seconds from the
 * `Retry-After` header when it is a positive number, otherwise "about a minute".
 */
export function ttsRateLimitMessage(
  copy: { ttsLimit: string; ttsLimitWait: string },
  retryAfter: string | null,
): string {
  const seconds = retryAfter === null ? NaN : Math.ceil(Number(retryAfter));
  return Number.isFinite(seconds) && seconds > 0
    ? copy.ttsLimitWait.replace("{seconds}", String(seconds))
    : copy.ttsLimit;
}
