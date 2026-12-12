/**
 * PROVISIONAL analysis for the RSI practice panel.
 *
 * This file is a temporary implementation written to the shared interface so
 * the UI can be built and tested now. It will be replaced by the shared
 * analysis module (a separate PR); the UI imports only `analyzePracticeTake`
 * and `mixToMono` from this path.
 *
 * The comparison is deliberately about timing, not accent. It measures how
 * closely the amplitude envelope of the take follows the target and whether
 * the target's pauses reappear in the take at roughly the same places.
 */

/** A silent run inside a clip, in seconds from the start of that clip. */
export interface PracticePause {
  start: number;
  end: number;
}

export interface PracticeTakeAnalysis {
  /** 0..1 envelope cross-correlation peak. */
  sync: number;
  /** Take first sound vs target first sound, in seconds. Negative: take is earlier. */
  lagSeconds: number;
  /** Target first sound to last sound, in seconds. */
  targetSeconds: number;
  /** Take first sound to last sound, in seconds. */
  takeSeconds: number;
  targetPauses: PracticePause[];
  takePauses: PracticePause[];
  /**
   * For each target pause, the start difference to the nearest take pause
   * after aligning by `lagSeconds`, or null when the nearest is over 0.6 s
   * away.
   */
  pauseOffsets: Array<number | null>;
  /**
   * Optional. True when the take looks like it captured the reference from a
   * speaker instead of the learner; the sync value is then not trustworthy.
   */
  leakSuspected?: boolean;
}

/** RMS envelope frame length, in seconds. */
export const PRACTICE_FRAME_SECONDS = 0.02;
/** RMS envelope hop, in seconds. */
export const PRACTICE_HOP_SECONDS = 0.01;
/** A frame is silent this far below the clip's own speech level (90th percentile). */
export const PRACTICE_SILENCE_DB = -42;
/** Shortest run counted as a pause. */
export const PRACTICE_MIN_PAUSE_SECONDS = 0.2;
/** Pauses starting or ending this close to a clip edge are edge silence, not pauses. */
export const PRACTICE_EDGE_IGNORE_SECONDS = 0.2;
/** A target pause matches a take pause when starts are this close after alignment. */
export const PRACTICE_PAUSE_MATCH_SECONDS = 0.6;
/** Widest lag searched. Also capped at one target length. */
export const PRACTICE_MAX_LAG_SECONDS = 2.5;
/** Quantile of frame RMS treated as the clip's speech level. */
export const PRACTICE_SPEECH_QUANTILE = 0.9;
/** The correlation search must see at least this much overlapping audio. */
export const PRACTICE_MIN_OVERLAP_SECONDS = 0.1;

interface Envelope {
  values: Float64Array;
  audioSeconds: number;
}

interface Bounds {
  start: number;
  end: number;
}

function emptyAnalysis(targetSeconds = 0, takeSeconds = 0): PracticeTakeAnalysis {
  return {
    sync: 0,
    lagSeconds: 0,
    targetSeconds,
    takeSeconds,
    targetPauses: [],
    takePauses: [],
    pauseOffsets: [],
  };
}

/** Average channels into one mono signal. Returns an empty array for no input. */
export function mixToMono(channels: Float32Array[]): Float32Array {
  if (!channels.length) return new Float32Array(0);
  let length = 0;
  for (const channel of channels) length = Math.max(length, channel.length);
  const out = new Float32Array(length);
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      const sample = channel[i];
      if (Number.isFinite(sample)) out[i] += sample;
    }
  }
  for (let i = 0; i < out.length; i += 1) out[i] /= channels.length;
  return out;
}

/** Root-mean-square amplitude of fixed frames, 10 ms apart. */
function rmsEnvelope(signal: Float32Array, sampleRate: number): Envelope | null {
  const frameSamples = Math.max(1, Math.round(PRACTICE_FRAME_SECONDS * sampleRate));
  const hopSamples = Math.max(1, Math.round(PRACTICE_HOP_SECONDS * sampleRate));
  if (signal.length < frameSamples) return null;
  const count = Math.floor((signal.length - frameSamples) / hopSamples) + 1;
  if (count < 2) return null;
  const hopSeconds = hopSamples / sampleRate;
  const frameSeconds = frameSamples / sampleRate;
  const values = new Float64Array(count);
  for (let frame = 0; frame < count; frame += 1) {
    const from = frame * hopSamples;
    const to = from + frameSamples;
    let sum = 0;
    for (let i = from; i < to; i += 1) {
      const sample = signal[i];
      if (Number.isFinite(sample)) sum += sample * sample;
    }
    values[frame] = Math.sqrt(sum / (to - from));
  }
  return { values, audioSeconds: (count - 1) * hopSeconds + frameSeconds };
}

function quantile(values: Float64Array, q: number): number {
  if (!values.length) return 0;
  const sorted = Array.from(values).sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[index];
}

function silenceThreshold(values: Float64Array): number {
  const level = quantile(values, PRACTICE_SPEECH_QUANTILE);
  // A clip with no audible speech has no meaningful pause structure.
  if (!(level > 1e-6) || !Number.isFinite(level)) return 0;
  return level * 10 ** (PRACTICE_SILENCE_DB / 20);
}

/** First and last audible frames, in seconds from the start of the clip. */
function speechBounds(values: Float64Array, threshold: number): Bounds | null {
  if (!(threshold > 0)) return null;
  const hopSeconds = PRACTICE_HOP_SECONDS;
  const frameSeconds = PRACTICE_FRAME_SECONDS;
  let first = -1;
  let last = -1;
  for (let frame = 0; frame < values.length; frame += 1) {
    if (values[frame] <= threshold) continue;
    if (first < 0) first = frame;
    last = frame;
  }
  if (first < 0) return null;
  return {
    start: first * hopSeconds,
    end: last * hopSeconds + frameSeconds,
  };
}

/** Silence runs in seconds, relative to the clip's own speech level. */
function findPauses(envelope: Envelope): PracticePause[] {
  const threshold = silenceThreshold(envelope.values);
  if (!(threshold > 0)) return [];
  const { values, audioSeconds } = envelope;
  const hopSeconds = PRACTICE_HOP_SECONDS;
  const frameSeconds = PRACTICE_FRAME_SECONDS;
  const pauses: PracticePause[] = [];
  let runStart = -1;
  const flush = (endFrameExclusive: number) => {
    if (runStart < 0) return;
    const start = runStart * hopSeconds;
    const end = (endFrameExclusive - 1) * hopSeconds + frameSeconds;
    runStart = -1;
    if (end - start < PRACTICE_MIN_PAUSE_SECONDS) return;
    // Edge silence is the clip's own boundary, not a pause the learner made.
    if (start < PRACTICE_EDGE_IGNORE_SECONDS) return;
    if (end > audioSeconds - PRACTICE_EDGE_IGNORE_SECONDS) return;
    pauses.push({ start, end });
  };
  for (let frame = 0; frame < values.length; frame += 1) {
    if (values[frame] <= threshold) {
      if (runStart < 0) runStart = frame;
    } else {
      flush(frame);
    }
  }
  flush(values.length);
  return pauses;
}

/** Zero-mean Pearson correlation of the target and take envelopes at `shift`. */
function correlation(target: Float64Array, take: Float64Array, start: number, end: number, shift: number): number {
  const count = end - start;
  if (count < 2) return 0;
  let targetMean = 0;
  let takeMean = 0;
  for (let i = start; i < end; i += 1) {
    targetMean += target[i];
    takeMean += take[i + shift];
  }
  targetMean /= count;
  takeMean /= count;
  let covariance = 0;
  let targetVariance = 0;
  let takeVariance = 0;
  for (let i = start; i < end; i += 1) {
    const a = target[i] - targetMean;
    const b = take[i + shift] - takeMean;
    covariance += a * b;
    targetVariance += a * a;
    takeVariance += b * b;
  }
  if (!(targetVariance > 0) || !(takeVariance > 0)) return 0;
  const value = covariance / Math.sqrt(targetVariance * takeVariance);
  return Number.isFinite(value) ? value : 0;
}

/** Peak normalized envelope correlation over a plausible lag range. */
function syncPeak(target: Envelope, take: Envelope): number {
  const targetFrames = target.values.length;
  const takeFrames = take.values.length;
  const maxLagSeconds = Math.min(PRACTICE_MAX_LAG_SECONDS, Math.max(0.25, target.audioSeconds));
  const maxShift = Math.floor(maxLagSeconds / PRACTICE_HOP_SECONDS);
  const minOverlapFrames = Math.max(4, Math.ceil(PRACTICE_MIN_OVERLAP_SECONDS / PRACTICE_HOP_SECONDS));
  const longer = Math.max(targetFrames, takeFrames);

  let best = { sync: 0, score: 0 };
  for (let shift = -maxShift; shift <= maxShift; shift += 1) {
    const start = Math.max(0, -shift);
    const end = Math.min(targetFrames, takeFrames - shift);
    const overlap = end - start;
    if (overlap < minOverlapFrames) continue;
    const value = correlation(target.values, take.values, start, end, shift);
    // Weight by overlap so a few matching frames at an extreme lag cannot win.
    const score = value * (overlap / longer);
    if (score > best.score) best = { sync: value, score };
  }
  return Math.max(0, Math.min(1, best.sync));
}

/**
 * Compare one take with the target clip.
 *
 * - `sync` is the peak of a zero-mean normalized cross-correlation of the two
 *   RMS envelopes over ±min(2.5 s, target length), clamped 0..1.
 * - `lagSeconds` is the take's first audible sound minus the target's first
 *   audible sound.
 * - Pauses are silent runs at least 200 ms long and 42 dB below the clip's own
 *   speech level, ignoring the first and last 200 ms.
 * - `pauseOffsets` walks the target pauses and reports the start difference to
 *   the nearest take pause after aligning by `lagSeconds`; over 0.6 s is null.
 */
export function analyzePracticeTake(
  target: Float32Array,
  take: Float32Array,
  sampleRate: number,
): PracticeTakeAnalysis {
  if (!(sampleRate > 0) || !Number.isFinite(sampleRate)) return emptyAnalysis();

  const targetEnvelope = rmsEnvelope(target, sampleRate);
  const takeEnvelope = rmsEnvelope(take, sampleRate);
  if (!targetEnvelope) return emptyAnalysis();

  const targetPauses = findPauses(targetEnvelope);
  if (!takeEnvelope) {
    return { ...emptyAnalysis(), targetPauses, pauseOffsets: targetPauses.map(() => null) };
  }

  const targetThreshold = silenceThreshold(targetEnvelope.values);
  const takeThreshold = silenceThreshold(takeEnvelope.values);
  const targetBounds = speechBounds(targetEnvelope.values, targetThreshold);
  const takeBounds = speechBounds(takeEnvelope.values, takeThreshold);
  const targetSeconds = targetBounds ? targetBounds.end - targetBounds.start : 0;
  const takeSeconds = takeBounds ? takeBounds.end - takeBounds.start : 0;
  const lagSeconds = targetBounds && takeBounds ? takeBounds.start - targetBounds.start : 0;

  const takePauses = findPauses(takeEnvelope);
  const pauseOffsets = targetPauses.map((targetPause) => {
    let nearest: number | null = null;
    for (const takePause of takePauses) {
      const difference = takePause.start - lagSeconds - targetPause.start;
      if (nearest === null || Math.abs(difference) < Math.abs(nearest)) nearest = difference;
    }
    return nearest !== null && Math.abs(nearest) <= PRACTICE_PAUSE_MATCH_SECONDS ? nearest : null;
  });

  return {
    sync: syncPeak(targetEnvelope, takeEnvelope),
    lagSeconds,
    targetSeconds,
    takeSeconds,
    targetPauses,
    takePauses,
    pauseOffsets,
  };
}
