import { parseBuffer } from "music-metadata";

/**
 * Playing time of an MP3 clip in seconds, read from its headers by
 * music-metadata. On all 141 real MiMo clips (24 kHz mono MPEG-2 Layer 3 with a
 * Xing header) it ran 0.048–0.064 s above ffprobe, which leaves out the
 * encoder delay. Throws if the bytes are not a readable MP3.
 */
export async function mp3Seconds(audio: Uint8Array): Promise<number> {
  const { format } = await parseBuffer(audio, { mimeType: "audio/mpeg" });
  const seconds = format.duration;
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    throw new Error("The MP3 has no readable duration");
  }
  return seconds;
}
