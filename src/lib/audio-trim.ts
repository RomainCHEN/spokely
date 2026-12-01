import audioBufferToWav from "audiobuffer-to-wav";

/**
 * MiMo returns 24 kHz mono speech. Decoding at that rate keeps a trimmed clip
 * at source quality without doubling its size by upsampling to the device rate.
 */
const DECODE_SAMPLE_RATE = 24_000;
const WINDOW_SECONDS = 0.02;
/** About 34 dB below the clip's loudest 20 ms window. */
const RELATIVE_THRESHOLD = 0.02;
/** About -54 dBFS, above the -65 to -110 dBFS floor measured in real MiMo clips. */
const ABSOLUTE_THRESHOLD = 0.002;
/** Room kept around the detected speech so soft onsets and word-final releases survive. */
const LEAD_PAD_SECONDS = 0.05;
const TRAIL_PAD_SECONDS = 0.08;

/** Sample range to keep; `end` is exclusive. */
export interface SpeechBounds {
  start: number;
  end: number;
}

/**
 * Finds where speech starts and ends, using 20 ms RMS windows against a
 * threshold relative to the clip's own peak. Returns null when no window is
 * audible (a silent clip), so the caller keeps the clip unchanged.
 */
export function findSpeechBounds(channels: Float32Array[], sampleRate: number): SpeechBounds | null {
  const length = channels[0]?.length ?? 0;
  if (!length) return null;
  const window = Math.max(1, Math.round(sampleRate * WINDOW_SECONDS));
  const count = Math.ceil(length / window);
  const rms = new Float64Array(count);
  let peak = 0;
  for (let w = 0; w < count; w += 1) {
    const from = w * window;
    const to = Math.min(length, from + window);
    let sum = 0;
    for (const data of channels) {
      for (let i = from; i < to; i += 1) sum += data[i] * data[i];
    }
    const value = Math.sqrt(sum / ((to - from) * channels.length));
    rms[w] = value;
    if (value > peak) peak = value;
  }

  const threshold = Math.max(peak * RELATIVE_THRESHOLD, ABSOLUTE_THRESHOLD);
  let first = -1;
  let last = -1;
  for (let w = 0; w < count; w += 1) {
    if (rms[w] <= threshold) continue;
    if (first < 0) first = w;
    last = w;
  }
  if (first < 0) return null;

  return {
    start: Math.max(0, first * window - Math.round(LEAD_PAD_SECONDS * sampleRate)),
    end: Math.min(length, (last + 1) * window + Math.round(TRAIL_PAD_SECONDS * sampleRate)),
  };
}

let decoder: OfflineAudioContext | null = null;

/**
 * Removes the leading and trailing silence a synthesized clip carries, so the
 * pause inserted between clips is the whole audible pause. The trimmed clip
 * is re-encoded as WAV and still plays through an ordinary audio element.
 * Rejects when the clip cannot be decoded.
 */
export async function trimSpeechSilence(blob: Blob): Promise<Blob> {
  decoder ??= new OfflineAudioContext({ numberOfChannels: 1, length: 1, sampleRate: DECODE_SAMPLE_RATE });
  const decoded = await decoder.decodeAudioData(await blob.arrayBuffer());
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
  const bounds = findSpeechBounds(channels, decoded.sampleRate);
  if (!bounds || (bounds.start === 0 && bounds.end === decoded.length)) return blob;

  const trimmed = new AudioBuffer({
    length: bounds.end - bounds.start,
    numberOfChannels: decoded.numberOfChannels,
    sampleRate: decoded.sampleRate,
  });
  channels.forEach((data, i) => trimmed.copyToChannel(data.subarray(bounds.start, bounds.end), i));
  return new Blob([audioBufferToWav(trimmed)], { type: "audio/wav" });
}
