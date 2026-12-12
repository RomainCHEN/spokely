import type { Score } from "./types";

/**
 * Reference-audio playback state in the studio, as pure transitions.
 *
 * `usePlayback` runs each read (one press of a play control) and owns its
 * audio element, TTS requests and timers. It reports what happens to them
 * as `PlaybackAction`s; the studio, the score and the teleprompter render
 * from the resulting `PlaybackState` only.
 *
 * By `playingGroup` (P), `loadingGroup` (L) and `paused`:
 * - idle: P and L are null.
 * - loading: P = L = the block's id. A clip is being fetched, its `play()`
 *   has not settled, or the pause the score inserts between two clips is
 *   running. A pause clicked here is an intent: `paused` turns true at once,
 *   and the next clip lands paused when it attaches.
 * - playing or paused: P = id, L is null.
 * A read that fails ends idle, with a notice that offers Try again.
 */
export interface PlaybackState {
  /** Block that is playing or paused: "full", `para-N`, a sentence group's id, or a line id. */
  playingGroup: string | null;
  /** Same id while that block waits for a clip, its `play()` or an inserted pause. */
  loadingGroup: string | null;
  /** Shown as paused, including a pause asked for while loading. */
  paused: boolean;
  /** Clip being read, counted from 1, out of the read's clips. */
  progress: { index: number; total: number } | null;
  /** Paragraph of the clip being read. */
  activeParagraph: number | null;
  /** Score line the voice is speaking now. */
  currentLine: string | null;
  /** Text of the notice at the bottom of the studio and over the teleprompter. */
  notice: string | null;
  /** The notice offers Try again. */
  retryable: boolean;
  /** The wait for a clip has outlasted an ordinary load. */
  checking: boolean;
  /** That wait is for the read's first clip. */
  firstClip: boolean;
}

export const IDLE_PLAYBACK: PlaybackState = {
  playingGroup: null,
  loadingGroup: null,
  paused: false,
  progress: null,
  activeParagraph: null,
  currentLine: null,
  notice: null,
  retryable: false,
  checking: false,
  firstClip: false,
};

export type PlaybackAction =
  /** A read of `total` clips starts and replaces whatever played before. */
  | { type: "start"; id: string; total: number }
  /** The read moves to clip `index` (0-based) and waits for it. */
  | { type: "load"; id: string; index: number; total: number; paragraph: number | null }
  /** The wait for the clip is long enough to say so. */
  | { type: "checking"; firstClip: boolean }
  /** The clip arrived or failed. */
  | { type: "settled" }
  | { type: "line"; line: string | null }
  /** The clip ended and the score's pause before the next one runs. */
  | { type: "gap"; id: string }
  /** The clip's `play()` resolved. */
  | { type: "started"; id: string }
  /** The clip attached, or its `play()` settled, after a pause was asked for. */
  | { type: "held"; id: string }
  /** The browser refused to play the clip without a fresh gesture. */
  | { type: "blocked"; id: string; message: string }
  | { type: "pause" }
  /** Pause clicked while loading: `paused` follows the intent. */
  | { type: "pauseIntent"; paused: boolean }
  | { type: "resumed" }
  | { type: "resumeFailed"; message: string }
  | { type: "fail"; message: string }
  /** The read reached its end, with a notice when clips were skipped. */
  | { type: "finish"; notice?: { message: string; retryable: boolean } }
  /** Stop the read. The notice stays. */
  | { type: "cancel" }
  /** A message in the notice. Without `retryable`, Try again stays as it was. */
  | { type: "notice"; message: string; retryable?: boolean }
  | { type: "clearNotice" };

/**
 * `state` with `changes`, or `state` itself when nothing changes, so an
 * update that changes nothing (the line follower runs every animation frame)
 * lets React skip the render.
 */
function patch(state: PlaybackState, changes: Partial<PlaybackState>): PlaybackState {
  for (const key of Object.keys(changes) as (keyof PlaybackState)[]) {
    if (!Object.is(state[key], changes[key])) return { ...state, ...changes };
  }
  return state;
}

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  switch (action.type) {
    case "start": {
      const id = action.total > 0 ? action.id : null;
      return { ...IDLE_PLAYBACK, playingGroup: id, loadingGroup: id, progress: { index: 0, total: action.total } };
    }
    case "load":
      return patch(state, {
        loadingGroup: action.id,
        activeParagraph: action.paragraph,
        progress: { index: action.index + 1, total: action.total },
      });
    case "checking":
      return patch(state, { checking: true, firstClip: action.firstClip });
    case "settled":
      return patch(state, { checking: false, firstClip: false });
    case "line":
      return patch(state, { currentLine: action.line });
    case "gap":
      return patch(state, { loadingGroup: action.id });
    case "started":
      return patch(state, { loadingGroup: null, playingGroup: action.id, paused: false });
    case "held":
      return patch(state, { loadingGroup: null, playingGroup: action.id, paused: true });
    case "blocked":
      return patch(state, {
        loadingGroup: null,
        playingGroup: action.id,
        paused: true,
        notice: action.message,
        retryable: true,
      });
    case "pause":
      return patch(state, { paused: true });
    case "pauseIntent":
      return patch(state, { paused: action.paused });
    case "resumed":
      return patch(state, { paused: false });
    case "resumeFailed":
      return patch(state, { paused: true, notice: action.message, retryable: true });
    case "fail":
      // `activeParagraph` keeps the paragraph the read stopped in.
      return patch(state, {
        playingGroup: null,
        loadingGroup: null,
        paused: false,
        // A failed read must not leave a stale "1/2" bar on screen.
        progress: null,
        currentLine: null,
        checking: false,
        firstClip: false,
        notice: action.message,
        retryable: true,
      });
    case "finish":
      return patch(state, {
        playingGroup: null,
        loadingGroup: null,
        paused: false,
        progress: null,
        activeParagraph: null,
        currentLine: null,
        ...(action.notice ? { notice: action.notice.message, retryable: action.notice.retryable } : {}),
      });
    case "cancel":
      return patch(state, {
        playingGroup: null,
        loadingGroup: null,
        paused: false,
        progress: null,
        activeParagraph: null,
        currentLine: null,
        checking: false,
        firstClip: false,
      });
    case "notice":
      return patch(
        state,
        action.retryable === undefined
          ? { notice: action.message }
          : { notice: action.message, retryable: action.retryable },
      );
    case "clearNotice":
      return patch(state, { notice: null, retryable: false });
  }
}
