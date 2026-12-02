import { describe, expect, it } from "vitest";
import { mp3Seconds } from "@/lib/audio-duration";
import { longClip, toneClip } from "./helpers/mimo-fetch";

/**
 * The fixtures are ffmpeg-made 24 kHz mono MP3s of 1 s and 12 s; ffprobe
 * reads them as 1.022 s and 12.022 s, and music-metadata is within one frame
 * (0.024 s) of that.
 */
describe("mp3Seconds", () => {
  it("reads the length of a real MP3", async () => {
    expect(await mp3Seconds(toneClip(0))).toBeCloseTo(1.022, 1);
    expect(await mp3Seconds(longClip())).toBeCloseTo(12.022, 1);
  });

  it("throws on bytes that are not an MP3", async () => {
    await expect(mp3Seconds(Buffer.from("not an mp3 at all"))).rejects.toThrow();
  });
});
