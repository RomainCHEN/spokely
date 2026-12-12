import { describe, expect, it } from "vitest";
import { COPY } from "../src/lib/copy";
import { ttsRateLimitMessage } from "../src/lib/tts-rate-limit";

describe("ttsRateLimitMessage", () => {
  for (const lang of ["en", "zh"] as const) {
    const copy = COPY[lang].studio;

    it(`${lang}: names the seconds from Retry-After`, () => {
      const message = ttsRateLimitMessage(copy, "60");
      expect(message).toContain("60");
      expect(message).not.toContain("{seconds}");
    });

    it(`${lang}: rounds a fractional wait up`, () => {
      expect(ttsRateLimitMessage(copy, "12.2")).toContain("13");
    });

    it(`${lang}: falls back to about a minute without a usable header`, () => {
      for (const header of [null, "", "0", "-5", "soon"]) {
        expect(ttsRateLimitMessage(copy, header)).toBe(copy.ttsLimit);
      }
    });
  }
});
