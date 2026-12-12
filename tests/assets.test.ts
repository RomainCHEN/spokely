import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** The landing film poster loads with the page, so its bytes are page weight. */
const MEDIA_DIR = path.resolve(import.meta.dirname, "../public/media");
const POSTER_BUDGET_BYTES = 150 * 1024;

describe("landing film poster", () => {
  it("ships one poster under the 150 KB budget", () => {
    const posters = readdirSync(MEDIA_DIR).filter((name) => /^spokely-promo-poster\./.test(name));
    expect(posters).toHaveLength(1);

    const bytes = statSync(path.join(MEDIA_DIR, posters[0])).size;
    // A zero-byte file would pass a naive upper-bound check.
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThan(POSTER_BUDGET_BYTES);
  });
});
