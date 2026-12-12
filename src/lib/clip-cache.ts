/**
 * The studio's cache of trimmed clip object URLs, one URL per TTS cache key.
 *
 * A read can request the same key twice: two chunks reading the same line, or
 * a withheld clip re-read as pieces that repeat a text. The cache is
 * first-wins. The URL already stored stays, because an audio element may
 * already be attached to it (playing, queued, or paused), and the duplicate
 * is revoked instead. Revoking the cached URL would silence that element.
 *
 * A trim is asynchronous, so it can resolve after the read that asked for it
 * was cancelled, or after the hook itself unmounted and revoked the cache.
 * A URL stored then would outlive the cleanup that should have revoked it,
 * so a stale trim revokes its URL and stores nothing.
 */

/** Revokes an object URL; `URL.revokeObjectURL` in the browser. */
export type RevokeClipUrl = (url: string) => void;

/** What happened to a freshly created clip URL. */
export type ClipUrlOutcome =
  /** The URL was new to the cache and is now stored under the key. */
  | { status: "stored"; url: string }
  /** The key was already cached: the new URL is revoked, the cached one kept. */
  | { status: "cached"; url: string }
  /** The read is gone: the new URL is revoked and nothing was stored. */
  | { status: "stale" };

/**
 * Store a freshly created clip URL in `cache` under `key`, or revoke it.
 *
 * `stale` is true when the read that trimmed the clip was cancelled or the
 * hook unmounted while the trim ran; the cache must not be touched then.
 * Otherwise the first URL for a key wins and a duplicate is revoked.
 *
 * The returned URL is the one the caller should attach: the new URL for
 * "stored", the already-cached one for "cached", and none for "stale".
 */
export function storeClipUrl(
  cache: Map<string, string>,
  key: string,
  url: string,
  options: { stale: boolean; revoke: RevokeClipUrl },
): ClipUrlOutcome {
  if (options.stale) {
    options.revoke(url);
    return { status: "stale" };
  }
  const cached = cache.get(key);
  if (cached !== undefined) {
    options.revoke(url);
    return { status: "cached", url: cached };
  }
  cache.set(key, url);
  return { status: "stored", url };
}
