import { describe, expect, it } from "vitest";
import {
  finishNotice,
  IDLE_PLAYBACK,
  markUnavailable,
  MAX_CONSECUTIVE_SKIPS,
  NO_SKIPS,
  NO_UNAVAILABLE,
  playbackReducer,
  tallyPlayed,
  tallySkipped,
  tooManySkips,
  unavailableIn,
  type PlaybackAction,
  type PlaybackState,
} from "@/lib/score/playback-state";
import type { Score } from "@/lib/score/types";

function run(actions: PlaybackAction[], from: PlaybackState = IDLE_PLAYBACK): PlaybackState {
  return actions.reduce(playbackReducer, from);
}

/** A two-clip full-script read waiting for its first clip. */
const LOADING = run([
  { type: "start", id: "full", total: 2 },
  { type: "load", id: "full", index: 0, total: 2, paragraph: 0 },
]);
const PLAYING = run([{ type: "started", id: "full" }], LOADING);

describe("starting a read", () => {
  it("names the block as playing and loading, with an empty progress bar", () => {
    expect(run([{ type: "start", id: "full", total: 3 }])).toEqual({
      ...IDLE_PLAYBACK,
      playingGroup: "full",
      loadingGroup: "full",
      progress: { index: 0, total: 3 },
    });
  });

  it("replaces the state of the read before it, notice included", () => {
    const failed = run([{ type: "fail", message: "down" }], LOADING);
    expect(failed.notice).toBe("down");
    expect(run([{ type: "start", id: "para-1", total: 1 }], failed)).toEqual({
      ...IDLE_PLAYBACK,
      playingGroup: "para-1",
      loadingGroup: "para-1",
      progress: { index: 0, total: 1 },
    });
  });

  it("plays nothing when the read has no clips", () => {
    const state = run([{ type: "start", id: "full", total: 0 }]);
    expect(state.playingGroup).toBeNull();
    expect(state.loadingGroup).toBeNull();
    expect(state.progress).toEqual({ index: 0, total: 0 });
  });
});

describe("moving through the clips", () => {
  it("counts the clip from 1 and names its paragraph", () => {
    expect(LOADING.progress).toEqual({ index: 1, total: 2 });
    expect(LOADING.activeParagraph).toBe(0);
    const next = run([{ type: "load", id: "full", index: 1, total: 2, paragraph: 1 }], PLAYING);
    expect(next.loadingGroup).toBe("full");
    expect(next.progress).toEqual({ index: 2, total: 2 });
    expect(next.activeParagraph).toBe(1);
  });

  it("clears the paragraph for a clip outside the score", () => {
    expect(run([{ type: "load", id: "0-1", index: 0, total: 1, paragraph: null }], LOADING).activeParagraph).toBeNull();
  });

  it("follows the progress of a read whose clip was split into pieces", () => {
    const split = run([{ type: "load", id: "full", index: 1, total: 3, paragraph: 1 }], PLAYING);
    expect(split.progress).toEqual({ index: 2, total: 3 });
  });

  it("plays the clip once its play() resolves", () => {
    expect(PLAYING).toMatchObject({ playingGroup: "full", loadingGroup: null, paused: false });
  });

  it("marks the inserted pause between clips as loading", () => {
    const gap = run([{ type: "gap", id: "full" }], PLAYING);
    expect(gap).toMatchObject({ playingGroup: "full", loadingGroup: "full", paused: false });
  });

  it("names the line being spoken", () => {
    const state = run([{ type: "line", line: "0-1" }], PLAYING);
    expect(state.currentLine).toBe("0-1");
    expect(run([{ type: "line", line: null }], state).currentLine).toBeNull();
  });

  it("returns the same state when an update changes nothing", () => {
    const state = run([{ type: "line", line: "0-1" }], PLAYING);
    expect(playbackReducer(state, { type: "line", line: "0-1" })).toBe(state);
    expect(playbackReducer(PLAYING, { type: "started", id: "full" })).toBe(PLAYING);
    expect(playbackReducer(IDLE_PLAYBACK, { type: "cancel" })).toBe(IDLE_PLAYBACK);
  });
});

describe("the checking note", () => {
  it("says the first clip is being prepared, or the next line checked", () => {
    expect(run([{ type: "checking", firstClip: true }], LOADING)).toMatchObject({ checking: true, firstClip: true });
    expect(run([{ type: "checking", firstClip: false }], LOADING)).toMatchObject({ checking: true, firstClip: false });
  });

  it("goes away once the clip arrives or fails", () => {
    const checking = run([{ type: "checking", firstClip: true }], LOADING);
    expect(run([{ type: "settled" }], checking)).toMatchObject({ checking: false, firstClip: false });
  });
});

describe("pause and resume", () => {
  it("pauses a playing clip and resumes it", () => {
    const paused = run([{ type: "pause" }], PLAYING);
    expect(paused).toMatchObject({ playingGroup: "full", loadingGroup: null, paused: true });
    const resumed = run([{ type: "resumed" }], paused);
    expect(resumed).toMatchObject({ playingGroup: "full", loadingGroup: null, paused: false });
    expect(resumed.progress).toEqual(PLAYING.progress);
  });

  it("keeps the read paused, with Try again, when resuming fails", () => {
    const paused = run([{ type: "pause" }], PLAYING);
    const state = run([{ type: "resumeFailed", message: "blocked" }], paused);
    expect(state).toMatchObject({ playingGroup: "full", paused: true, notice: "blocked", retryable: true });
  });

  it("records a pause clicked while loading, and a second click takes it back", () => {
    const intent = run([{ type: "pauseIntent", paused: true }], LOADING);
    expect(intent).toMatchObject({ playingGroup: "full", loadingGroup: "full", paused: true });
    expect(run([{ type: "pauseIntent", paused: false }], intent).paused).toBe(false);
  });

  it("lands paused when the clip attaches after a pause was asked for", () => {
    const intent = run([{ type: "pauseIntent", paused: true }], LOADING);
    expect(run([{ type: "held", id: "full" }], intent)).toMatchObject({
      playingGroup: "full",
      loadingGroup: null,
      paused: true,
    });
  });

  it("keeps the position when a pause in the inserted gap is resumed", () => {
    const next = run(
      [
        { type: "gap", id: "full" },
        { type: "pauseIntent", paused: true },
        { type: "load", id: "full", index: 1, total: 2, paragraph: 1 },
        { type: "held", id: "full" },
      ],
      PLAYING,
    );
    expect(next).toMatchObject({ paused: true, progress: { index: 2, total: 2 } });
    expect(run([{ type: "resumed" }], next)).toMatchObject({ paused: false, progress: { index: 2, total: 2 } });
  });

  it("holds the clip paused, with Try again, when the browser blocks autoplay", () => {
    expect(run([{ type: "blocked", id: "full", message: "autoplay" }], LOADING)).toMatchObject({
      playingGroup: "full",
      loadingGroup: null,
      paused: true,
      notice: "autoplay",
      retryable: true,
    });
  });
});

describe("a failed read", () => {
  it("stops, clears the progress bar, and offers Try again", () => {
    const checking = run(
      [
        { type: "line", line: "0-0" },
        { type: "checking", firstClip: false },
      ],
      PLAYING,
    );
    expect(run([{ type: "fail", message: "down" }], checking)).toEqual({
      ...IDLE_PLAYBACK,
      activeParagraph: 0,
      notice: "down",
      retryable: true,
    });
  });

  it("clears the progress of a paused read too", () => {
    const paused = run([{ type: "pause" }], PLAYING);
    const failed = run([{ type: "fail", message: "audio" }], paused);
    expect(failed.progress).toBeNull();
    expect(failed.paused).toBe(false);
  });
});

describe("the end of a read", () => {
  it("returns to idle without a notice when nothing was skipped", () => {
    expect(run([{ type: "finish" }], PLAYING)).toEqual(IDLE_PLAYBACK);
  });

  it("sums up skipped lines without Try again when something played", () => {
    const state = run([{ type: "finish", notice: { message: "Finished. 1 line skipped.", retryable: false } }], PLAYING);
    expect(state).toEqual({ ...IDLE_PLAYBACK, notice: "Finished. 1 line skipped." });
  });

  it("says nothing played, with Try again, when every clip was skipped", () => {
    const state = run([{ type: "finish", notice: { message: "Nothing played.", retryable: true } }], LOADING);
    expect(state).toEqual({ ...IDLE_PLAYBACK, notice: "Nothing played.", retryable: true });
  });

  it("keeps a notice the read already shows", () => {
    const blocked = run([{ type: "blocked", id: "full", message: "autoplay" }], LOADING);
    const finished = run([{ type: "finish" }], blocked);
    expect(finished).toMatchObject({ notice: "autoplay", retryable: true, playingGroup: null });
  });
});

describe("stopping a read", () => {
  it("clears every playback field and keeps the notice", () => {
    const busy = run(
      [
        { type: "line", line: "0-0" },
        { type: "checking", firstClip: true },
        { type: "notice", message: "copy failed" },
      ],
      PLAYING,
    );
    expect(run([{ type: "cancel" }], busy)).toEqual({ ...IDLE_PLAYBACK, notice: "copy failed" });
  });

  it("clears the paragraph a failed read left highlighted", () => {
    const failed = run([{ type: "fail", message: "down" }], PLAYING);
    expect(failed.activeParagraph).toBe(0);
    expect(run([{ type: "cancel" }], failed)).toEqual({ ...IDLE_PLAYBACK, notice: "down", retryable: true });
  });
});

describe("the notice", () => {
  it("can replace the text alone, so an earlier Try again stays", () => {
    const failed = run([{ type: "fail", message: "down" }], PLAYING);
    expect(run([{ type: "notice", message: "clipboard" }], failed)).toMatchObject({
      notice: "clipboard",
      retryable: true,
    });
    expect(run([{ type: "notice", message: "clipboard", retryable: false }], failed)).toMatchObject({
      notice: "clipboard",
      retryable: false,
    });
  });

  it("is dismissed together with Try again", () => {
    const failed = run([{ type: "fail", message: "down" }], PLAYING);
    expect(run([{ type: "clearNotice" }], failed)).toMatchObject({ notice: null, retryable: false });
  });
});

const COPY = {
  skippedOne: "Finished. 1 line skipped.",
  skippedMany: "Finished. {count} lines skipped.",
  skippedAll: "Nothing played.",
};

/** `count` distinct sentence line keys under `tag`, standing in for what a skipped clip reads. */
const keys = (tag: string, count = 1) => Array.from({ length: count }, (_, i) => `${tag}-${i}`);

describe("counting skipped clips", () => {
  it("counts a paragraph once, however many of its pieces are refused", () => {
    let tally = NO_SKIPS;
    tally = tallySkipped(tally, { index: 0, lineKeys: keys("0", 2), paragraph: 0, refused: true });
    tally = tallySkipped(tally, { index: 1, lineKeys: keys("1", 3), paragraph: 0, refused: true });
    tally = tallySkipped(tally, { index: 2, lineKeys: keys("2", 1), paragraph: 0, refused: true });
    expect(tally.inARow).toBe(1);
    expect(tally.lineKeys.size).toBe(6);
    expect(tooManySkips(tally)).toBe(false);
  });

  it("counts a sentence line once when several clips or pieces of it are skipped", () => {
    let tally = NO_SKIPS;
    tally = tallySkipped(tally, { index: 0, lineKeys: ["0-0"], paragraph: 0, refused: true });
    tally = tallySkipped(tally, { index: 1, lineKeys: ["0-0"], paragraph: 0, refused: true });
    tally = tallySkipped(tally, { index: 2, lineKeys: ["0-0", "0-3"], paragraph: 0, refused: false });
    expect(tally.lineKeys.size).toBe(2);
  });

  it("stops after three paragraphs in a row are refused", () => {
    let tally = NO_SKIPS;
    for (const paragraph of [0, 1])
      tally = tallySkipped(tally, { index: paragraph, lineKeys: keys(`${paragraph}`), paragraph, refused: true });
    expect(tooManySkips(tally)).toBe(false);
    tally = tallySkipped(tally, { index: 2, lineKeys: keys("2"), paragraph: 2, refused: true });
    expect(MAX_CONSECUTIVE_SKIPS).toBe(3);
    expect(tooManySkips(tally)).toBe(true);
  });

  it("counts every refused clip outside a paragraph", () => {
    let tally = NO_SKIPS;
    for (const index of [0, 1, 2]) tally = tallySkipped(tally, { index, lineKeys: keys(`${index}`), refused: true });
    expect(tally.inARow).toBe(3);
    expect(tooManySkips(tally)).toBe(true);
  });

  it("starts the count again once a clip plays", () => {
    let tally = NO_SKIPS;
    tally = tallySkipped(tally, { index: 0, lineKeys: keys("0"), paragraph: 0, refused: true });
    tally = tallySkipped(tally, { index: 1, lineKeys: keys("1"), paragraph: 1, refused: true });
    tally = tallyPlayed(tally);
    expect(tally).toMatchObject({ inARow: 0, runStart: null, playedAny: true });
    expect(tally.lineKeys.size).toBe(2);
    expect(tally.counted.size).toBe(0);
    // A paragraph counted before the clip played counts again.
    tally = tallySkipped(tally, { index: 3, lineKeys: keys("3"), paragraph: 1, refused: true });
    expect(tally.inARow).toBe(1);
  });

  it("does not count a piece the read could no longer afford to request", () => {
    let tally = NO_SKIPS;
    for (const index of [0, 1, 2, 3])
      tally = tallySkipped(tally, { index, lineKeys: keys(`${index}`, 2), paragraph: index, refused: false });
    expect(tally).toMatchObject({ inARow: 0, runStart: 0 });
    expect(tally.lineKeys.size).toBe(8);
    expect(tooManySkips(tally)).toBe(false);
  });

  it("keeps the first clip of a run of skips for Try again", () => {
    let tally = tallyPlayed(NO_SKIPS);
    tally = tallySkipped(tally, { index: 4, lineKeys: keys("4"), paragraph: 2, refused: false });
    tally = tallySkipped(tally, { index: 5, lineKeys: keys("5"), paragraph: 3, refused: true });
    tally = tallySkipped(tally, { index: 6, lineKeys: keys("6"), paragraph: 4, refused: true });
    expect(tally.runStart).toBe(4);
    expect(tallyPlayed(tally).runStart).toBeNull();
  });
});

describe("the notice at the end of a read", () => {
  it("is absent when nothing was skipped", () => {
    expect(finishNotice(tallyPlayed(NO_SKIPS), COPY)).toBeUndefined();
  });

  it("sums up skipped lines when something played", () => {
    const one = tallySkipped(tallyPlayed(NO_SKIPS), { index: 1, lineKeys: keys("1"), paragraph: 1, refused: true });
    expect(finishNotice(one, COPY)).toEqual({ message: "Finished. 1 line skipped.", retryable: false });
    const four = tallySkipped(one, { index: 2, lineKeys: keys("2", 3), paragraph: 2, refused: true });
    expect(finishNotice(four, COPY)).toEqual({ message: "Finished. 4 lines skipped.", retryable: false });
  });

  it("says nothing played, with Try again, when every clip was skipped", () => {
    const tally = tallySkipped(NO_SKIPS, { index: 0, lineKeys: keys("0", 4), paragraph: 0, refused: true });
    expect(finishNotice(tally, COPY)).toEqual({ message: "Nothing played.", retryable: true });
  });
});

describe("lines marked as skipped", () => {
  const scoreA = { version: 1 } as unknown as Score;
  const scoreB = { version: 1 } as unknown as Score;

  it("marks skipped lines and clears a line once its audio plays", () => {
    const marked = markUnavailable(NO_UNAVAILABLE, scoreA, ["0-0", "0-1"], true);
    expect([...unavailableIn(marked, scoreA)]).toEqual(["0-0", "0-1"]);
    const cleared = markUnavailable(marked, scoreA, ["0-1"], false);
    expect([...unavailableIn(cleared, scoreA)]).toEqual(["0-0"]);
  });

  it("returns the same marks when nothing changes", () => {
    const marked = markUnavailable(NO_UNAVAILABLE, scoreA, ["0-0"], true);
    expect(markUnavailable(marked, scoreA, ["0-0"], true)).toBe(marked);
    expect(markUnavailable(marked, scoreA, ["1-0"], false)).toBe(marked);
    expect(markUnavailable(marked, scoreA, [], true)).toBe(marked);
  });

  it("shows no marks on a new or cleared score", () => {
    const marked = markUnavailable(NO_UNAVAILABLE, scoreA, ["0-0"], true);
    expect(unavailableIn(marked, scoreB).size).toBe(0);
    expect(unavailableIn(marked, null).size).toBe(0);
  });

  it("drops the old score's marks when a read of a new score marks a line", () => {
    const old = markUnavailable(NO_UNAVAILABLE, scoreA, ["0-0", "0-1"], true);
    const fresh = markUnavailable(old, scoreB, ["1-0"], true);
    expect(fresh.score).toBe(scoreB);
    expect([...unavailableIn(fresh, scoreB)]).toEqual(["1-0"]);
  });

  it("starts clean when a read of a new score clears a line", () => {
    const old = markUnavailable(NO_UNAVAILABLE, scoreA, ["0-0"], true);
    const fresh = markUnavailable(old, scoreB, ["0-0"], false);
    expect(fresh).toEqual({ score: scoreB, lines: new Set() });
    expect(unavailableIn(fresh, scoreA).size).toBe(0);
  });
});
