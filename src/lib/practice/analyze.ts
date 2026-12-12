/**
 * Client-side comparison of one RSI (repetitive synchronous imitation) take
 * with the reference clip. Pure functions over decoded mono PCM: no DOM, no
 * network, no provider calls, so Vitest can drive it with synthetic signals.
 *
 * The comparison is deliberately about timing, not accent. It measures how
 * closely the amplitude envelope of the take follows the target (a normalized
 * cross-correlation peak) and whether the target's pauses reappear in the take
 * at roughly the same places. It never scores pronunciation or "native-ness".
 */

/** A silent run inside a clip, in seconds from the start of that clip. */
export interface PracticePause {
  start: number;
  end: number;
  duration: number;
}

export interface PracticePauseMatch {
  /** Start of the target pause, in target seconds. */
  targetStart: number;
  /** Start of the take pause, in take seconds (not yet shifted by the lag). */
  takeStart: number;
  /** `(takeStart - lagSeconds) - targetStart`: 0 means perfectly aligned. */
  delta: number;
}

export interface PracticeReport {
  /** 0..1 normalized envelope cross-correlation peak. */
  sync: number;
  /** Take offset vs target at the best lag, in seconds. Positive: take is late. */
  lagSeconds: number;
  targetSeconds: number;
  takeSeconds: number;
  targetPauses: PracticePause[];
  takePauses: PracticePause[];
  /** Number of target pauses that found a take pause within the match window. */
  matchedPauses: number;
  /** Take pauses left without a target pause. */
  extraPauses: number;
  pauseMatches: PracticePauseMatch[];
}

/** RMS envelope frame length, in seconds. */
export const PRACTICE_FRAME_SECONDS = 0.02;
/** RMS envelope hop, in seconds. */
export const PRACTICE_HOP_SECONDS = 0.01;
/**
 * A frame is silent when it sits this far below the clip's own speech level
 * (the 90th percentile of frame RMS). -42 dB is inside the suggested -40..-45
 * dB band and forgiving of room tone from a laptop microphone.
 */
export const PRACTICE_SILENCE_DB = -42;
/** Shortest run counted as a pause. */
export const PRACTICE_MIN_PAUSE_SECONDS = 0.15;
/** Pauses starting or ending this close to a clip edge are edge silence, not pauses. */
export const PRACTICE_EDGE_IGNORE_SECONDS = 0.2;
/** A target pause matches a take pause when their midpoints are this close after alignment. */
export const PRACTICE_PAUSE_MATCH_SECONDS = 0.35;
/** Widest lag searched. Also capped at one target length, so a short clip cannot drift forever. */
export const PRACTICE_MAX_LAG_SECONDS = 2.5;
/** Quantile of frame RMS treated as the clip's speech level. */
export const PRACTICE_SPEECH_QUANTILE = 0.9;
/**
 * The correlation search must see at least this much overlapping audio, so a
 * huge lag cannot "match" a couple of frames by chance.
 */
export const PRACTICE_MIN_OVERLAP_SECONDS = 0.1;

interface Envelope {
  values: Float64Array;
  frameSamples: number;
  hopSamples: number;
  sampleRate: number;
  /** Whole-clip length in seconds, including any frames omitted from the tail. */
  seconds: number;
}

function emptyReport(targetSeconds: number, takeSeconds: number): PracticeReport {
  return {
    sync: 0,
    lagSeconds: 0,
    targetSeconds,
    takeSeconds,
    targetPauses: [],
    takePauses: [],
    matchedPauses: 0,
    extraPauses: 0,
    pauseMatches: [],
  };
}

function secondsOf(signal: Float32Array, sampleRate: number): number {
  if (!(sampleRate > 0) || !Number.isFinite(sampleRate)) return 0;
  return signal.length / sampleRate;
}

/** Root-mean-square amplitude of fixed frames, 10 ms apart. */
function rmsEnvelope(signal: Float32Array, sampleRate: number): Envelope | null {
  const frameSamples = Math.max(1, Math.round(PRACTICE_FRAME_SECONDS * sampleRate));
  const hopSamples = Math.max(1, Math.round(PRACTICE_HOP_SECONDS * sampleRate));
  if (signal.length < frameSamples) return null;
  const count = Math.floor((signal.length - frameSamples) / hopSamples) + 1;
  if (count < 2) return null;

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
  return { values, frameSamples, hopSamples, sampleRate, seconds: signal.length / sampleRate };
}

function quantile(values: Float64Array, q: number): number {
  if (!values.length) return 0;
  const sorted = Array.from(values).sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[index];
}

/** Silence runs in seconds, relative to the clip's own speech level. */
function findPauses(envelope: Envelope): PracticePause[] {
  const level = quantile(envelope.values, PRACTICE_SPEECH_QUANTILE);
  // A clip with no audible speech has no meaningful pause structure.
  if (!(level > 1e-6) || !Number.isFinite(level)) return [];
  const threshold = level * 10 ** (PRACTICE_SILENCE_DB / 20);
  const { values, hopSamples, frameSamples, sampleRate, seconds } = envelope;

  const pauses: PracticePause[] = [];
  let runStart = -1;
  const flush = (endFrameExclusive: number) => {
    if (runStart < 0) return;
    const start = (runStart * hopSamples) / sampleRate;
    // A run of frames ends where its last frame's window ends.
    const end = ((endFrameExclusive - 1) * hopSamples + frameSamples) / sampleRate;
    const duration = end - start;
    runStart = -1;
    if (duration < PRACTICE_MIN_PAUSE_SECONDS) return;
    // Edge silence is the clip's own boundary, not a pause the learner made.
    if (start < PRACTICE_EDGE_IGNORE_SECONDS) return;
    if (end > seconds - PRACTICE_EDGE_IGNORE_SECONDS) return;
    pauses.push({ start, end, duration });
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

/** Zero-mean Pearson correlation over the given aligned windows. */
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

/**
 * Best normalized envelope correlation and the lag that produces it.
 * `shift` is in frames: take frame `i + shift` is compared with target frame
 * `i`, so a positive shift means the take is late.
 */
function bestLag(target: Envelope, take: Envelope): { sync: number; lagSeconds: number } {
  const hopSeconds = target.hopSamples / target.sampleRate;
  const targetSeconds = target.seconds;
  const maxLagSeconds = Math.min(PRACTICE_MAX_LAG_SECONDS, Math.max(0.25, targetSeconds));
  const maxShift = Math.floor(maxLagSeconds / hopSeconds);
  const minOverlapFrames = Math.max(4, Math.ceil(PRACTICE_MIN_OVERLAP_SECONDS / hopSeconds));
  // Overlap-only correlation can peak on a few matching frames at an extreme
  // lag, so lag selection is weighted by how much of the longer clip overlaps.
  // `sync` below still reports the plain normalized correlation at that lag.
  const longer = Math.max(target.values.length, take.values.length);

  let best = { sync: 0, shift: 0, score: 0 };
  for (let shift = -maxShift; shift <= maxShift; shift += 1) {
    const start = Math.max(0, -shift);
    const end = Math.min(target.values.length, take.values.length - shift);
    const overlap = end - start;
    if (overlap < minOverlapFrames) continue;
    const value = correlation(target.values, take.values, start, end, shift);
    const score = value * (overlap / longer);
    if (score > best.score) best = { sync: value, shift, score };
  }
  const sync = Math.max(0, Math.min(1, best.sync));
  return { sync, lagSeconds: best.shift * hopSeconds };
}

/**
 * Compare one take with the target clip.
 *
 * - `sync` is the peak of a zero-mean normalized cross-correlation of the two
 *   RMS envelopes, searched over ±min(2.5 s, target length), and clamped to
 *   0..1. Silence-only or too-short input yields 0, never NaN.
 * - `lagSeconds` is the take offset at that peak (positive: take is late).
 * - Pauses are silent runs at least 150 ms long, at least 42 dB below the
 *   clip's own speech level, ignoring the first and last 200 ms.
 * - A target pause matches a take pause when their midpoints are within
 *   350 ms after shifting the take by `lagSeconds`; matching is one-to-one.
 */
export function analyzePracticeTake(
  target: Float32Array,
  take: Float32Array,
  sampleRate: number,
): PracticeReport {
  const targetSeconds = secondsOf(target, sampleRate);
  const takeSeconds = secondsOf(take, sampleRate);
  if (!(sampleRate > 0) || !Number.isFinite(sampleRate)) return emptyReport(targetSeconds, takeSeconds);

  const targetEnvelope = rmsEnvelope(target, sampleRate);
  if (!targetEnvelope) return emptyReport(targetSeconds, takeSeconds);
  const targetPauses = findPauses(targetEnvelope);

  const takeEnvelope = rmsEnvelope(take, sampleRate);
  // A take too short to frame has nothing to correlate, but the target's own
  // pauses are still useful to the caller.
  if (!takeEnvelope) return { ...emptyReport(targetSeconds, takeSeconds), targetPauses };

  const takePauses = findPauses(takeEnvelope);
  const { sync, lagSeconds } = bestLag(targetEnvelope, takeEnvelope);

  interface Candidate {
    targetIndex: number;
    takeIndex: number;
    match: PracticePauseMatch;
    distance: number;
  }
  const candidates: Candidate[] = [];
  targetPauses.forEach((targetPause, targetIndex) => {
    const targetMid = (targetPause.start + targetPause.end) / 2;
    takePauses.forEach((takePause, takeIndex) => {
      const alignedMid = (takePause.start + takePause.end) / 2 - lagSeconds;
      const distance = Math.abs(alignedMid - targetMid);
      if (distance > PRACTICE_PAUSE_MATCH_SECONDS) return;
      candidates.push({
        targetIndex,
        takeIndex,
        distance,
        match: {
          targetStart: targetPause.start,
          takeStart: takePause.start,
          delta: takePause.start - lagSeconds - targetPause.start,
        },
      });
    });
  });

  candidates.sort((a, b) => a.distance - b.distance);
  const usedTargets = new Set<number>();
  const usedTakes = new Set<number>();
  const pauseMatches: PracticePauseMatch[] = [];
  for (const candidate of candidates) {
    if (usedTargets.has(candidate.targetIndex) || usedTakes.has(candidate.takeIndex)) continue;
    usedTargets.add(candidate.targetIndex);
    usedTakes.add(candidate.takeIndex);
    pauseMatches.push(candidate.match);
  }
  pauseMatches.sort((a, b) => a.targetStart - b.targetStart);

  return {
    sync,
    lagSeconds,
    targetSeconds,
    takeSeconds,
    targetPauses,
    takePauses,
    matchedPauses: pauseMatches.length,
    extraPauses: takePauses.length - pauseMatches.length,
    pauseMatches,
  };
}
