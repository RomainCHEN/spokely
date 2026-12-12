import { describe, expect, it } from "vitest";
import { storeClipUrl } from "@/lib/clip-cache";

/** A cache plus the URLs a revoke callback was called with. */
function setup(entries: [string, string][] = []) {
  const cache = new Map(entries);
  const revoked: string[] = [];
  const revoke = (url: string) => revoked.push(url);
  return { cache, revoked, revoke };
}

describe("storing a trimmed clip URL", () => {
  it("stores a key's first URL and attaches it", () => {
    const { cache, revoked, revoke } = setup();
    expect(storeClipUrl(cache, "line-1", "blob:first", { stale: false, revoke })).toEqual({
      status: "stored",
      url: "blob:first",
    });
    expect([...cache]).toEqual([["line-1", "blob:first"]]);
    expect(revoked).toEqual([]);
  });

  it("keeps the cached URL for a duplicate key and revokes the new one", () => {
    const { cache, revoked, revoke } = setup([["line-1", "blob:first"]]);
    expect(storeClipUrl(cache, "line-1", "blob:second", { stale: false, revoke })).toEqual({
      status: "cached",
      url: "blob:first",
    });
    // The cached URL may be attached to a playing or queued audio element, so
    // it is never the one revoked.
    expect([...cache]).toEqual([["line-1", "blob:first"]]);
    expect(revoked).toEqual(["blob:second"]);
  });

  it("revokes every later URL for a key, keeping only the first", () => {
    const { cache, revoked, revoke } = setup();
    storeClipUrl(cache, "line-1", "blob:first", { stale: false, revoke });
    storeClipUrl(cache, "line-1", "blob:second", { stale: false, revoke });
    storeClipUrl(cache, "line-1", "blob:third", { stale: false, revoke });
    expect([...cache.values()]).toEqual(["blob:first"]);
    expect(revoked).toEqual(["blob:second", "blob:third"]);
  });

  it("revokes a trim that finished after the read was cancelled and stores nothing", () => {
    const { cache, revoked, revoke } = setup();
    expect(storeClipUrl(cache, "line-1", "blob:late", { stale: true, revoke })).toEqual({
      status: "stale",
    });
    expect(cache.size).toBe(0);
    expect(revoked).toEqual(["blob:late"]);
  });

  it("leaves an existing entry alone when a stale trim reaches a cached key", () => {
    const { cache, revoked, revoke } = setup([["line-1", "blob:first"]]);
    expect(storeClipUrl(cache, "line-1", "blob:late", { stale: true, revoke })).toEqual({
      status: "stale",
    });
    expect([...cache]).toEqual([["line-1", "blob:first"]]);
    expect(revoked).toEqual(["blob:late"]);
  });
});
