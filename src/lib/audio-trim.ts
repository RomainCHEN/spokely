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
/**
 * The last sound of a clip is non-speech, and the clip ends before it, when it
 * follows at least this much silence, lasts under `NOISE_MAX_SECONDS` and
 * peaks under `NOISE_RELATIVE_PEAK` of the clip's peak. In 100 real MiMo clips
 * the noises follow 1.12 to 1.38 s of silence, last 0.28 to 0.32 s and peak 11
 * to 19 dB under the clip (MiMo recognition hears no word in them). The six
 * real final sounds after 1 s or more of silence last at least 0.60 s and peak
 * within 1.2 dB of the clip. The quietest short real final word (0.46 s, 14 dB
 * under the clip) follows a 0.44 s pause.
 */
const NOISE_MIN_SILENCE_SECONDS = 1;
const NOISE_MAX_SECONDS = 0.5;
/** About -8 dB. */
const NOISE_RELATIVE_PEAK = 0.4;

/**
 * Shortest silence reported to line following. Between words the voice leaves
 * 0.03 to 0.05 s (median) and rarely 0.14 s or more; a pause the page marks
 * starts near 0.15 s.
 */
const SILENCE_RUN_MIN_SECONDS = 0.1;
/** Two silences this close are one pause: a click or breath noise inside a pause is not speech. */
const SILENCE_BRIDGE_SECONDS = 0.04;

/** Sample range to keep; `end` is exclusive. */
export interface SpeechBounds {
  start: number;
  end: number;
}

/** A silence inside the speech, in seconds from the start of the trimmed clip. */
export interface SilenceRun {
  start: number;
  end: number;
}

export interface SpeechAnalysis {
  bounds: SpeechBounds;
  /** Silences of at least `SILENCE_RUN_MIN_SECONDS` between the first and last speech window. */
  silences: SilenceRun[];
}

/**
 * Finds where speech starts and ends, using 20 ms RMS windows against a
 * threshold relative to the clip's own peak. A short, quiet sound after a long
 * silence at the end of the clip is not speech and is left out. Returns null
 * when no window is audible (a silent clip), so the caller keeps the clip
 * unchanged.
 */
export function findSpeechBounds(channels: Float32Array[], sampleRate: number): SpeechBounds | null {
  return analyzeSpeech(channels, sampleRate)?.bounds ?? null;
}

/**
 * `findSpeechBounds` plus the silences between the first and last speech
 * window, from the same RMS windows and threshold, so the trimmer and line
 * following read one measurement. Silence times are measured from the start of
 * the trimmed clip (`bounds.start`).
 */
export function analyzeSpeech(channels: Float32Array[], sampleRate: number): SpeechAnalysis | null {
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
  last = lastSpeechWindow(rms, threshold, last, peak);

  const bounds = {
    start: Math.max(0, first * window - Math.round(LEAD_PAD_SECONDS * sampleRate)),
    end: Math.min(length, (last + 1) * window + Math.round(TRAIL_PAD_SECONDS * sampleRate)),
  };
  const minWindows = Math.round(SILENCE_RUN_MIN_SECONDS / WINDOW_SECONDS);
  const bridgeWindows = Math.round(SILENCE_BRIDGE_SECONDS / WINDOW_SECONDS);
  // Runs of silent windows as [from, to), then joined across a blip of sound.
  const runs: [number, number][] = [];
  let runStart = -1;
  for (let w = first; w <= last + 1; w += 1) {
    const silent = w <= last && rms[w] <= threshold;
    if (silent && runStart < 0) runStart = w;
    if (!silent && runStart >= 0) {
      const previous = runs[runs.length - 1];
      if (previous && runStart - previous[1] <= bridgeWindows) previous[1] = w;
      else runs.push([runStart, w]);
      runStart = -1;
    }
  }
  const silences: SilenceRun[] = runs
    .filter(([from, to]) => to - from >= minWindows)
    .map(([from, to]) => ({
      start: (from * window - bounds.start) / sampleRate,
      end: (to * window - bounds.start) / sampleRate,
    }));
  return { bounds, silences };
}

/**
 * Returns the last window of speech. That is `last`, unless the final sound
 * is a short, quiet burst after a long silence, in which case it is the last
 * window before that silence.
 */
function lastSpeechWindow(rms: Float64Array, threshold: number, last: number, peak: number): number {
  const silentWindows = Math.round(NOISE_MIN_SILENCE_SECONDS / WINDOW_SECONDS);
  let firstOfTail = last;
  let tailPeak = 0;
  let silent = 0;
  for (let w = last; w >= 0; w -= 1) {
    if (rms[w] <= threshold) {
      silent += 1;
      continue;
    }
    if (silent >= silentWindows) {
      const tailSeconds = (last - firstOfTail + 1) * WINDOW_SECONDS;
      const isNoise = tailSeconds < NOISE_MAX_SECONDS && tailPeak < peak * NOISE_RELATIVE_PEAK;
      return isNoise ? w : last;
    }
    silent = 0;
    firstOfTail = w;
    tailPeak = Math.max(tailPeak, rms[w]);
  }
  return last;
}

let decoder: OfflineAudioContext | null = null;

/** A clip ready to play: its audio, how long it is, and the silences inside its speech. */
export interface TrimmedClip {
  blob: Blob;
  /** Length of `blob` in seconds. */
  seconds: number;
  /** Empty when the clip is silent. */
  silences: SilenceRun[];
}

/**
 * Removes the leading and trailing silence a synthesized clip carries, and a
 * trailing non-speech noise, so the pause inserted between clips is the whole
 * audible pause. The trimmed clip is re-encoded as WAV and still plays
 * through an ordinary audio element. The silences inside the speech come from
 * the same decode, for following the voice line by line.
 * Rejects when the clip cannot be decoded.
 */
export async function trimSpeechSilence(blob: Blob): Promise<TrimmedClip> {
  decoder ??= new OfflineAudioContext({ numberOfChannels: 1, length: 1, sampleRate: DECODE_SAMPLE_RATE });
  const decoded = await decoder.decodeAudioData(await blob.arrayBuffer());
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
  const analysis = analyzeSpeech(channels, decoded.sampleRate);
  if (!analysis) return { blob, seconds: decoded.duration, silences: [] };
  const { bounds, silences } = analysis;
  if (bounds.start === 0 && bounds.end === decoded.length) return { blob, seconds: decoded.duration, silences };

  const trimmed = new AudioBuffer({
    length: bounds.end - bounds.start,
    numberOfChannels: decoded.numberOfChannels,
    sampleRate: decoded.sampleRate,
  });
  channels.forEach((data, i) => trimmed.copyToChannel(data.subarray(bounds.start, bounds.end), i));
  return {
    blob: new Blob([audioBufferToWav(trimmed)], { type: "audio/wav" }),
    seconds: trimmed.duration,
    silences,
  };
}
