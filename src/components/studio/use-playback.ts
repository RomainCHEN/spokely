"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ttsCacheKey, ttsLinkHints } from "@/lib/score/tts";
import { SILENT_AUDIO, splitSpeechText, TTS_REQUEST_MAX } from "@/lib/speech";
import { trimSpeechSilence, type SilenceRun } from "@/lib/audio-trim";
import { estimateLineStarts, groupsForLines, lineIndexAt } from "@/lib/score/line-timing";
import { fallbackChunks, paragraphChunks, pauseGapMs, type PlaybackChunk } from "@/lib/score/playback";
import { scaledGapMs, type PlaybackSpeed } from "@/lib/playback-speed";
import type { PlaybackState } from "@/lib/score/playback-state";
import type { PresetId } from "@/lib/score/presets";
import type { TtsProsody } from "@/lib/score/tts-prosody";
import type { ParagraphScore, Score } from "@/lib/score/types";
import type { TtsVoice } from "@/lib/voices";
import { useLang } from "@/lib/i18n";

/** Chunks requested ahead of the one playing during continuous playback. */
const PREFETCH_AHEAD = 2;
/**
 * Continuous playback skips a clip the server withheld, but stops after this
 * many paragraphs in a row lost every piece they were re-read as: recognition
 * being down also withholds every clip, and skipping on would spend budget on
 * every remaining line while nothing plays. A paragraph counts once however
 * many clips it took; any clip that plays resets the count.
 */
const MAX_CONSECUTIVE_SKIPS = 3;
/**
 * TTS requests one read may spend re-reading clips the server withheld, in
 * place of those clips. A withheld clip is replaced by its sentence groups,
 * a withheld sentence group by its sentences, a withheld sentence by its
 * breath groups. Twelve is what the 71-word paragraph that failed on
 * 2026-12-12 needs to be re-read down to single sentences: its 4 sentence
 * groups and their 8 sentences. It is counted when a request starts, so a
 * piece whose clip is already cached costs nothing. A piece that would go
 * past the cap is not requested: its lines are marked "!" and skipped, as
 * they are when nothing smaller can be read. Every piece is verified like
 * any other clip: zero word errors or it is not played.
 */
const MAX_FALLBACK_REQUESTS = 12;
/**
 * A wait for the next clip longer than this, after its scheduled pause has
 * already played, shows the "checking" note. The unhidden waits measured on
 * 2026-12-01 were 1.4 s and 3.9 s.
 */
const CHECKING_NOTICE_MS = 1_200;
const NO_LINES: ReadonlySet<string> = new Set();

/** The server withheld this clip because it failed verification. */
class UnverifiedClipError extends Error {}

/** The read has spent MAX_FALLBACK_REQUESTS, so this piece was not requested. */
class FallbackBudgetSpent extends Error {}

/** Start or toggle the reference audio for one block of the score. */
export type PlayGroup = (
  id: string,
  text: string,
  hints?: string[],
  prosody?: TtsProsody,
  chunkMeta?: PlaybackChunk[],
  startAt?: number,
) => void;

/** What a read is requested with. A read in progress keeps the values it started with. */
export interface PlaybackSettings {
  score: Score | null;
  preset: PresetId;
  voice: TtsVoice;
  speed: PlaybackSpeed;
  fullLineProsody: boolean;
}

/**
 * The studio's reference-audio playback: the state the studio, the score and
 * the teleprompter render, and the actions their controls call. The audio
 * elements, the TTS requests and their cache, and the timers live here.
 */
export function usePlayback({ score, preset, voice, speed, fullLineProsody }: PlaybackSettings) {
  const { t } = useLang();
  const c = t.studio;
  const [playingGroup, setPlayingGroup] = useState<string | null>(null);
  const [loadingGroup, setLoadingGroup] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState<{ index: number; total: number } | null>(null);
  const [activeParagraph, setActiveParagraph] = useState<number | null>(null);
  // Id of the score line the voice is speaking right now, inside the block
  // that is playing. Null when nothing plays or the clip has no line timing.
  const [currentLine, setCurrentLine] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [audioError, setAudioError] = useState(false);
  // Lines whose reference audio was skipped, tagged with the score they
  // belong to, so a new or cleared score never shows stale marks.
  const [unavailable, setUnavailable] = useState<{ score: Score | null; lines: ReadonlySet<string> }>({
    score: null,
    lines: NO_LINES,
  });
  const [checkingAudio, setCheckingAudio] = useState(false);
  const [firstAudioWait, setFirstAudioWait] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const unlockRef = useRef<HTMLAudioElement | null>(null);
  const ttsCache = useRef<Map<string, string>>(new Map());
  // Length and silences of each cached clip, keyed by its object URL, for
  // following the voice line by line. Dropped with the URL.
  const clipTimings = useRef<Map<string, { seconds: number; silences: SilenceRun[] }>>(new Map());
  const stopFollowRef = useRef<(() => void) | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const lastPlayRef = useRef<{
    id: string;
    text: string;
    chunks?: PlaybackChunk[];
    hints?: string[];
    failedAt?: number;
  } | null>(null);
  const playToken = useRef(0);
  const pendingPauseRef = useRef(false);
  const gapTimerRef = useRef<number | null>(null);
  const checkingTimerRef = useRef<number | null>(null);
  // Read by playback callbacks at the moment a clip attaches or a gap starts,
  // so a speed change applies to the next clip and gap without restarting.
  const speedRef = useRef<PlaybackSpeed>(speed);

  useEffect(() => {
    speedRef.current = speed;
    // Apply to the clip that is playing (or paused) right now.
    const audio = audioRef.current;
    if (audio) {
      audio.defaultPlaybackRate = speed;
      audio.playbackRate = speed;
    }
  }, [speed]);

  useEffect(() => {
    return () => {
      playToken.current += 1;
      if (gapTimerRef.current !== null) {
        window.clearTimeout(gapTimerRef.current);
        gapTimerRef.current = null;
      }
      ttsAbortRef.current?.abort();
      stopFollowRef.current?.();
      audioRef.current?.pause();
      unlockRef.current?.pause();
      for (const url of ttsCache.current.values()) URL.revokeObjectURL(url);
      clipTimings.current.clear();
    };
  }, []);

  const clearPlaybackNotice = useCallback(() => {
    setTtsError(null);
    setAudioError(false);
    lastPlayRef.current = null;
  }, []);

  const cancelPlayback = useCallback(() => {
    playToken.current += 1;
    pendingPauseRef.current = false;
    if (gapTimerRef.current !== null) {
      window.clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    if (checkingTimerRef.current !== null) {
      window.clearTimeout(checkingTimerRef.current);
      checkingTimerRef.current = null;
    }
    setCheckingAudio(false);
    setFirstAudioWait(false);
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    stopFollowRef.current?.();
    stopFollowRef.current = null;
    setCurrentLine(null);
    audioRef.current?.pause();
    audioRef.current = null;
    unlockRef.current?.pause();
    unlockRef.current = null;
    setPlayingGroup(null);
    setLoadingGroup(null);
    setPaused(false);
    setPlaybackProgress(null);
    setActiveParagraph(null);
  }, []);

  const handlePlayGroup = useCallback<PlayGroup>(
    (id, text, hints, prosody, chunkMeta, startAt = 0) => {
      if (playingGroup === id) {
        const audio = audioRef.current;
        if (paused && audio && !audio.ended) {
          const token = playToken.current;
          pendingPauseRef.current = false;
          setTtsError(null);
          setAudioError(false);
          void audio
            .play()
            .then(() => {
              if (token !== playToken.current) return;
              setPaused(false);
            })
            .catch((error: unknown) => {
              if (token !== playToken.current) return;
              setPaused(true);
              setAudioError(true);
              setTtsError(
                error instanceof DOMException && error.name === "NotAllowedError"
                  ? c.autoplayBlocked
                  : c.ttsUnavailable,
              );
            });
          return;
        }
        if (loadingGroup === id) {
          // A chunk (first or any later one) is still loading or settling its
          // play(). Toggle the pause intent instead of touching audio or
          // cancelling: the pending checks in playFrom apply it once the
          // next chunk's audio actually attaches/settles, and toggling keeps
          // a second click during this window from getting stuck.
          pendingPauseRef.current = !pendingPauseRef.current;
          setPaused(pendingPauseRef.current);
          return;
        }
        if (audio && !audio.ended) {
          if (!audio.paused) audio.pause();
          setPaused(true);
          return;
        }
        cancelPlayback();
        return;
      }

      cancelPlayback();
      const token = playToken.current;
      const controller = new AbortController();
      ttsAbortRef.current = controller;
      setTtsError(null);
      setAudioError(false);
      setPlayingGroup(id);
      setLoadingGroup(id);
      setPaused(false);

      // Unlock audio inside the click gesture. The actual chunk is attached to
      // this element later; a new element would be blocked on strict browsers.
      const unlock = new Audio(SILENT_AUDIO);
      unlock.preload = "auto";
      unlockRef.current = unlock;
      void unlock.play().catch(() => {});

      // The session's own list: a withheld clip is replaced by smaller pieces
      // in place, which must not alter the memoized list a new click starts from.
      const chunks: PlaybackChunk[] =
        chunkMeta?.length
          ? [...chunkMeta]
          : prosody && text.length <= TTS_REQUEST_MAX
            ? [{ text, prosody, pause: prosody.pause }]
            : splitSpeechText(text).map((chunk) => ({ text: chunk }));
      lastPlayRef.current = { id, text, chunks, hints };
      const ttsKey = (chunk: PlaybackChunk) => ttsCacheKey(chunk, hints, preset, voice);
      setPlaybackProgress({ index: 0, total: chunks.length });
      if (!chunks.length) {
        setPlayingGroup(null);
        setLoadingGroup(null);
        return;
      }

      // One request per chunk object, so replacing a chunk in `chunks` leaves
      // the requests already in flight for the chunks after it attached.
      const tasks = new Map<PlaybackChunk, Promise<string>>();
      let playIndex = startAt;
      let nextToPrefetch = startAt;
      let skipped = 0;
      let consecutiveSkips = 0;
      let playedAny = false;
      let fallbackRequests = 0;
      const fallbackPieces = new Set<PlaybackChunk>();
      // A paragraph and every piece it was re-read as count once toward
      // MAX_CONSECUTIVE_SKIPS: a long paragraph whose sentence groups all fail
      // is one skipped paragraph, not three, so the rest of the script still
      // reads. A piece that plays clears the count.
      const countedParagraphs = new Set<number>();
      let skipRunStart: number | null = null;
      const playScore = score;

      // Marks or clears score lines whose audio was withheld. A mark stays
      // until that line's audio is verified again or the score changes.
      const markLines = (lineIds: string[], unavailableNow: boolean) => {
        if (!lineIds.length) return;
        setUnavailable((previous) => {
          const base = previous.score === playScore ? previous.lines : NO_LINES;
          const next = new Set(base);
          lineIds.forEach((lineId) => (unavailableNow ? next.add(lineId) : next.delete(lineId)));
          if (previous.score === playScore && next.size === base.size) return previous;
          return { score: playScore, lines: next };
        });
      };

      const clearCheckingTimer = () => {
        if (checkingTimerRef.current === null) return;
        window.clearTimeout(checkingTimerRef.current);
        checkingTimerRef.current = null;
      };

      const fail = (message: string, failedAt?: number) => {
        if (token !== playToken.current) return;
        if (lastPlayRef.current?.id === id) lastPlayRef.current.failedAt = failedAt;
        controller.abort();
        stopFollowRef.current?.();
        stopFollowRef.current = null;
        setCurrentLine(null);
        setPlayingGroup(null);
        setLoadingGroup(null);
        setPaused(false);
        setAudioError(true);
        setTtsError(message);
        // A failed read must not leave a stale "1/2" bar on screen.
        setPlaybackProgress(null);
        setCheckingAudio(false);
        setFirstAudioWait(false);
      };

      const evictChunk = (index: number) => {
        const chunk = chunks[index];
        if (!chunk) return;
        const cacheKey = ttsKey(chunk);
        const cached = ttsCache.current.get(cacheKey);
        if (!cached) return;
        URL.revokeObjectURL(cached);
        clipTimings.current.delete(cached);
        ttsCache.current.delete(cacheKey);
      };

      const fetchChunk = (index: number): Promise<string> => {
        const chunk = chunks[index];
        if (!chunk) return Promise.reject(new Error(c.ttsUnavailable));
        const existing = tasks.get(chunk);
        if (existing) return existing;
        const task = (async () => {
          const cacheKey = ttsKey(chunk);
          const cached = ttsCache.current.get(cacheKey);
          if (cached) return cached;
          if (fallbackPieces.has(chunk)) {
            // A piece of a withheld clip; see MAX_FALLBACK_REQUESTS.
            if (fallbackRequests >= MAX_FALLBACK_REQUESTS) throw new FallbackBudgetSpent();
            fallbackRequests += 1;
          }
          const response = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: chunk.text,
              hints: chunk.hints ?? hints,
              preset,
              voice,
              prosody: chunk.prosody,
              ...(fullLineProsody ? { fullLineProsody: true } : {}),
            }),
            // Matches the route's 60 s limit: a clip that fails verification
            // is re-synthesized and re-checked on the server before it returns.
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)]),
          });
          if (!response.ok) {
            const failure = (await response.json().catch(() => null)) as { reason?: unknown } | null;
            // Keep the daily-budget "come back tomorrow" nuance distinct from
            // the per-visitor rate limit.
            if (response.status === 429) {
              throw new Error(failure?.reason === "budget" ? c.ttsBudget : c.ttsLimit);
            }
            // The server withheld a clip that did not say the script's words;
            // say so instead of reporting a generic outage.
            if (failure?.reason === "verification") throw new UnverifiedClipError(c.ttsUnverified);
            throw new Error(c.ttsUnavailable);
          }
          const blob = await response.blob();
          if (!blob.size || !blob.type.startsWith("audio/")) {
            throw new Error("The reference voice returned an empty clip.");
          }
          // Trim once per clip, before caching, so replays reuse the trimmed audio.
          const trimmed = await trimSpeechSilence(blob).catch(() => {
            throw new Error(c.audioError);
          });
          const url = URL.createObjectURL(trimmed.blob);
          if (ttsCache.current.size >= 128) {
            const oldest = ttsCache.current.keys().next().value;
            if (oldest) {
              const oldUrl = ttsCache.current.get(oldest);
              if (oldUrl) {
                URL.revokeObjectURL(oldUrl);
                clipTimings.current.delete(oldUrl);
              }
              ttsCache.current.delete(oldest);
            }
          }
          ttsCache.current.set(cacheKey, url);
          clipTimings.current.set(url, { seconds: trimmed.seconds, silences: trimmed.silences });
          return url;
        })();
        tasks.set(chunk, task);
        return task;
      };

      // The pieces to re-read a withheld clip as. A piece the read cannot
      // afford (MAX_FALLBACK_REQUESTS) is refused when its request would start.
      const piecesFor = (chunk: PlaybackChunk): PlaybackChunk[] => {
        const paragraph = playScore?.paragraphs.find((candidate) => candidate.index === chunk.paragraphIndex);
        if (!paragraph) return [];
        const pieces = fallbackChunks(chunk, paragraph, fullLineProsody);
        pieces.forEach((piece) => fallbackPieces.add(piece));
        return pieces;
      };

      // Keep the current chunk and two ahead in flight: one ahead stalls when a
      // short clip plus its pause is shorter than the next request's latency.
      // Prefetching advances only while playback is not paused, so a paused
      // session never spends TTS budget beyond the chunks already requested;
      // resuming (the clip's `playing` event) catches the window up.
      const prefetch = () => {
        if (token !== playToken.current || controller.signal.aborted || pendingPauseRef.current) return;
        while (nextToPrefetch < chunks.length && nextToPrefetch <= playIndex + PREFETCH_AHEAD) {
          const index = nextToPrefetch;
          nextToPrefetch += 1;
          void fetchChunk(index).catch(() => {
            // playFrom reports the error when it reaches this chunk.
          });
        }
      };

      // Names the line being spoken from the clip's media time (`currentTime`),
      // which playback speed does not scale, so speed changes, pauses and
      // seeks need no special case. Runs on animation frames while the clip
      // plays and once more on pause and seek. Returns the function that
      // detaches it.
      const followLines = (audio: HTMLAudioElement, lineIds: string[], starts: number[]) => {
        let frame = 0;
        const show = () => {
          if (token !== playToken.current) return;
          setCurrentLine(lineIds[lineIndexAt(starts, audio.currentTime)]);
        };
        const tick = () => {
          frame = 0;
          show();
          if (!audio.paused && !audio.ended) frame = requestAnimationFrame(tick);
        };
        const run = () => {
          if (!frame) frame = requestAnimationFrame(tick);
        };
        const settle = () => {
          cancelAnimationFrame(frame);
          frame = 0;
          show();
        };
        audio.addEventListener("playing", run);
        audio.addEventListener("pause", settle);
        audio.addEventListener("ended", settle);
        audio.addEventListener("seeked", show);
        return () => {
          cancelAnimationFrame(frame);
          frame = 0;
          audio.removeEventListener("playing", run);
          audio.removeEventListener("pause", settle);
          audio.removeEventListener("ended", settle);
          audio.removeEventListener("seeked", show);
        };
      };

      const stopFollowing = () => {
        stopFollowRef.current?.();
        stopFollowRef.current = null;
        setCurrentLine(null);
      };

      const playFrom = (index: number) => {
        if (token !== playToken.current || controller.signal.aborted) return;
        if (index >= chunks.length) {
          stopFollowing();
          setPlayingGroup(null);
          setLoadingGroup(null);
          setPaused(false);
          setPlaybackProgress(null);
          setActiveParagraph(null);
          if (skipped > 0) {
            if (playedAny) {
              setAudioError(false);
              setTtsError(
                skipped === 1 ? t.score.skippedOne : t.score.skippedMany.replace("{count}", String(skipped)),
              );
            } else {
              // Every clip in this read was withheld, so nothing played. A
              // "Finished." summary would describe a read that never happened.
              setAudioError(true);
              if (lastPlayRef.current?.id === id) lastPlayRef.current.failedAt = startAt;
              setTtsError(t.score.skippedAll);
            }
          }
          return;
        }
        playIndex = index;
        setLoadingGroup(id);
        setActiveParagraph(chunks[index]?.paragraphIndex ?? null);
        setPlaybackProgress({ index: index + 1, total: chunks.length });
        prefetch();
        // The wait has already outlasted the ordinary start-up load: say the
        // audio is being prepared, whether it is the first clip or a later one.
        clearCheckingTimer();
        checkingTimerRef.current = window.setTimeout(() => {
          checkingTimerRef.current = null;
          if (token !== playToken.current) return;
          setCheckingAudio(true);
          setFirstAudioWait(index === startAt);
        }, CHECKING_NOTICE_MS);
        const settled = () => {
          if (token !== playToken.current) return;
          clearCheckingTimer();
          setCheckingAudio(false);
          setFirstAudioWait(false);
        };
        fetchChunk(index)
          .then((url) => {
            settled();
            if (token !== playToken.current || controller.signal.aborted) return;
            consecutiveSkips = 0;
            countedParagraphs.clear();
            skipRunStart = null;
            playedAny = true;
            markLines(chunks[index]?.lineIds ?? [id], false);
            const audio = unlockRef.current ?? new Audio();
            unlockRef.current = null;
            audio.src = url;
            // Setting src runs the media load algorithm, which resets
            // playbackRate to defaultPlaybackRate, so set both after src.
            audio.defaultPlaybackRate = speedRef.current;
            audio.playbackRate = speedRef.current;
            audioRef.current = audio;
            stopFollowing();
            // One line is the whole clip; several lines need the clip's
            // silences. A clip without score lines (a single line's own
            // button) shows no current line: the line itself is playing.
            const lineIds = chunks[index]?.lineIds ?? [];
            const timing = clipTimings.current.get(url);
            const lineGroups = playScore && lineIds.length > 1 && timing ? groupsForLines(playScore, lineIds) : null;
            if (lineIds.length === 1) setCurrentLine(lineIds[0]);
            else if (lineGroups && timing && timing.seconds > 0) {
              setCurrentLine(lineIds[0]);
              stopFollowRef.current = followLines(
                audio,
                lineIds,
                estimateLineStarts(lineGroups, timing.silences, timing.seconds),
              );
            }
            audio.onplaying = prefetch;
            audio.onended = () => {
              const nextIndex = index + 1;
              if (nextIndex >= chunks.length) {
                playFrom(nextIndex);
                return;
              }
              const gapMs = scaledGapMs(pauseGapMs(chunks[index]?.pause), speedRef.current);
              if (gapMs <= 0) {
                playFrom(nextIndex);
                return;
              }
              // The gap is real playback time too: mark it as loading so a Pause
              // click here records intent instead of cancelling the session.
              setLoadingGroup(id);
              gapTimerRef.current = window.setTimeout(() => {
                gapTimerRef.current = null;
                playFrom(nextIndex);
              }, gapMs);
            };
            audio.onerror = () => {
              evictChunk(index);
              fail(c.audioError, index);
            };
            if (pendingPauseRef.current) {
              // A pause was requested while this chunk was still loading, and
              // no audio existed yet to pause directly. Land directly in the
              // paused state without ever starting playback, so Resume
              // continues this exact chunk.
              pendingPauseRef.current = false;
              setLoadingGroup(null);
              setPlayingGroup(id);
              setPaused(true);
              return;
            }
            void audio
              .play()
              .then(() => {
                if (token !== playToken.current) return;
                setLoadingGroup(null);
                setPlayingGroup(id);
                if (pendingPauseRef.current) {
                  // play() resolved despite a pause click landing mid-flight
                  // (the pause() call lost the race against resolution).
                  // Immediately pause rather than let it keep playing, and
                  // land in paused state rather than overwriting with
                  // setPaused(false).
                  pendingPauseRef.current = false;
                  audio.pause();
                  setPaused(true);
                  return;
                }
                setPaused(false);
              })
              .catch((error: unknown) => {
                if (token !== playToken.current) return;
                setLoadingGroup(null);
                setPlayingGroup(id);
                if (pendingPauseRef.current) {
                  // This chunk's play() was interrupted by our own pause()
                  // call (an AbortError, not a real playback failure). Land
                  // in paused state instead of treating it as an error.
                  pendingPauseRef.current = false;
                  setPaused(true);
                  return;
                }
                if (error instanceof DOMException && error.name === "NotAllowedError") {
                  setPaused(true);
                  setAudioError(true);
                  setTtsError(c.autoplayBlocked);
                  return;
                }
                evictChunk(index);
                fail(c.ttsUnavailable, index);
              });
          })
          .catch((caught) => {
            settled();
            if (token !== playToken.current) return;
            // A withheld clip is first re-read in smaller pieces in its place
            // (`piecesFor`), so the rest of the read continues in order and
            // only the lines no piece could voice are lost.
            //
            // A piece that is still withheld is skipped instead of ending
            // the session: mark its lines and go straight to the next chunk.
            // No extra gap: the previous chunk's pause, and usually a wait
            // for this one, have already played, so adding this chunk's
            // pause would stack two pauses into one longer silence. A single
            // line has nothing to continue to and still stops with a message.
            // Only score chunks carry line ids; a single line split for length
            // has none, so it keeps the single-line behavior.
            const chunk = chunks[index];
            const lineIds = chunk?.lineIds ?? [];
            if (caught instanceof FallbackBudgetSpent) {
              // The read has spent its fallback requests, so this piece is
              // marked and skipped without one. It does not count toward
              // MAX_CONSECUTIVE_SKIPS: nothing was asked of the voice for it.
              stopFollowing();
              markLines(lineIds, true);
              skipped += lineIds.length;
              // Try again resumes at the first skipped line, whether it was
              // skipped for a refusal or for the spent budget.
              if (skipRunStart === null) skipRunStart = index;
              playFrom(index + 1);
              return;
            }
            if (caught instanceof UnverifiedClipError && chunk && lineIds.length > 0) {
              const pieces = piecesFor(chunk);
              if (pieces.length) {
                chunks.splice(index, 1, ...pieces);
                // The pieces take the withheld clip's place, ahead of the
                // prefetch cursor: fetch them now, in parallel with each
                // other. A chunk already in flight is not requested twice,
                // because its request is kept per chunk, not per position.
                nextToPrefetch = index;
                playFrom(index);
                return;
              }
            }
            if (caught instanceof UnverifiedClipError && chunks.length > 1 && lineIds.length > 0) {
              // The previous clip's current line must not linger on a skipped one.
              stopFollowing();
              markLines(lineIds, true);
              // Count score lines, not clips, to match the "!" marks a user sees.
              skipped += lineIds.length;
              if (skipRunStart === null) skipRunStart = index;
              // One skip per paragraph, however many clips or pieces of it
              // were withheld; see countedParagraphs.
              const paragraphIndex = chunk.paragraphIndex;
              if (paragraphIndex === undefined || !countedParagraphs.has(paragraphIndex)) {
                if (paragraphIndex !== undefined) countedParagraphs.add(paragraphIndex);
                consecutiveSkips += 1;
              }
              if (consecutiveSkips < MAX_CONSECUTIVE_SKIPS) {
                playFrom(index + 1);
                return;
              }
              // Too many in a row: stop, and let Try again resume from the
              // first clip of this run of skips. When nothing in this read has
              // played, say so: a failed verification message would suggest
              // the voice answered at all.
              fail(playedAny ? caught.message : t.score.skippedAll, skipRunStart ?? index);
              return;
            }
            const rawMessage = caught instanceof Error ? caught.message : c.ttsUnavailable;
            // Never surface the browser's raw "Failed to fetch" here.
            const networkFailure =
              caught instanceof TypeError || /failed to fetch|load failed|networkerror/i.test(rawMessage);
            fail(networkFailure ? c.ttsNetwork : rawMessage, index);
          });
      };

      playFrom(startAt);
    },
    [
      playingGroup,
      loadingGroup,
      paused,
      preset,
      voice,
      score,
      fullLineProsody,
      cancelPlayback,
      t.score.skippedOne,
      t.score.skippedMany,
      t.score.skippedAll,
      c.audioError,
      c.autoplayBlocked,
      c.ttsUnavailable,
      c.ttsUnverified,
      c.ttsLimit,
      c.ttsBudget,
      c.ttsNetwork,
    ],
  );

  // The teleprompter's paragraph control uses the same request shape as a
  // score paragraph's play button, so both share the cache and the voice.
  const handlePlayParagraph = useCallback(
    (paragraph: ParagraphScore) => {
      void handlePlayGroup(
        `para-${paragraph.index}`,
        paragraph.text,
        ttsLinkHints(paragraph.groups),
        undefined,
        paragraphChunks(paragraph, fullLineProsody),
      );
    },
    [handlePlayGroup, fullLineProsody],
  );

  /** Try again: the last read, from where it stopped. */
  const retry = useCallback(() => {
    const last = lastPlayRef.current;
    setTtsError(null);
    setAudioError(false);
    if (last) void handlePlayGroup(last.id, last.text, last.hints, undefined, last.chunks, last.failedAt ?? 0);
  }, [handlePlayGroup]);

  /** Close the notice. Try again goes with it. */
  const dismissNotice = useCallback(() => {
    setTtsError(null);
    setAudioError(false);
  }, []);

  /**
   * A message in the notice from outside playback (copying, exporting).
   * Without `retryable`, a Try again already shown stays.
   */
  const showNotice = useCallback((message: string | null, retryable?: boolean) => {
    if (retryable !== undefined) setAudioError(retryable);
    setTtsError(message);
  }, []);

  /**
   * Lines skipped in `shown`, the score on screen. A mark belongs to the
   * score its read started from, so a new or cleared score shows none.
   */
  const unavailableLinesFor = (shown: Score | null): ReadonlySet<string> =>
    shown && unavailable.score === shown ? unavailable.lines : NO_LINES;

  const state: PlaybackState = {
    playingGroup,
    loadingGroup,
    paused,
    progress: playbackProgress,
    activeParagraph,
    currentLine,
    notice: ttsError,
    retryable: audioError,
    checking: checkingAudio,
    firstClip: firstAudioWait,
  };

  return {
    ...state,
    unavailableLinesFor,
    playGroup: handlePlayGroup,
    playParagraph: handlePlayParagraph,
    cancel: cancelPlayback,
    clearNotice: clearPlaybackNotice,
    retry,
    dismissNotice,
    showNotice,
  };
}
