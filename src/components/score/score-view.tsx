"use client";

import { Fragment } from "react";
import { Loader2, Pause, Play } from "lucide-react";
import { clsx } from "clsx";
import type { Score, ScoreGroup, ScoreToken } from "@/lib/score/types";
import { isPunctuationToken } from "@/lib/score/lexicon";
import { isUncertain, tokenCues } from "@/lib/score/cues";
import { speechUnits } from "@/lib/score/speech-units";
import { ttsLinkHints } from "@/lib/score/tts";
import { prosodyFromGroup, type TtsProsody } from "@/lib/score/tts-prosody";
import { paragraphChunks, passageChunks, type PlaybackChunk } from "@/lib/score/playback";
import type { ScoreLayers } from "@/lib/score/layers";
import { DEFAULT_LAYERS } from "@/lib/score/layers";
import { useLang } from "@/lib/i18n";
import { LinkArc } from "./link-arc";
import { ToneContour } from "./tone-contour";

interface ScoreViewProps {
  score: Score;
  layers?: ScoreLayers;
  size?: "sm" | "md" | "lg";
  showPlay?: boolean;
  playingGroup?: string | null;
  loadingGroup?: string | null;
  paused?: boolean;
  activeParagraph?: number | null;
  /** Id (`${paragraph}-${group}`) of the line the voice is speaking now, inside the playing block. */
  currentLine?: string | null;
  /** Line ids whose audio was withheld by verification during playback. */
  unavailableLines?: ReadonlySet<string>;
  /** Tag each non-final group's nucleus in the TTS text (B1, default off). */
  fullLineProsody?: boolean;
  onPlayGroup?: (
    id: string,
    text: string,
    hints?: string[],
    prosody?: TtsProsody,
    chunks?: PlaybackChunk[],
  ) => void;
  className?: string;
}

function renderPeak(token: ScoreToken) {
  if (!token.peak) return token.text;
  const lower = token.text.toLowerCase();
  const needle = token.peak.toLowerCase();
  const at = lower.indexOf(needle);
  if (at === -1) return token.text;
  return (
    <>
      {token.text.slice(0, at)}
      <span className="score-peak">{token.text.slice(at, at + token.peak.length)}</span>
      {token.text.slice(at + token.peak.length)}
    </>
  );
}

function tokenTitle(token: ScoreToken, chunks: boolean, joinedLabel: string): string | undefined {
  const parts: string[] = [];
  if (chunks && token.join && token.joinHint) parts.push(`${joinedLabel}: “${token.joinHint}”`);
  if (token.say) parts.push(`sounds like “${token.say}”`);
  if (token.link && token.linkHint) parts.push(`link: ${token.linkHint}`);
  return parts.length ? parts.join(" · ") : undefined;
}

function BlockPlay({
  id,
  text,
  label,
  ariaLabel,
  playing,
  loading,
  paused,
  hints,
  chunks,
  onPlay,
}: {
  id: string;
  text: string;
  label: string;
  ariaLabel: string;
  playing: boolean;
  loading: boolean;
  paused: boolean;
  hints: string[];
  chunks?: PlaybackChunk[];
  onPlay: (
    id: string,
    text: string,
    hints?: string[],
    prosody?: TtsProsody,
    chunks?: PlaybackChunk[],
  ) => void;
}) {
  const { t } = useLang();
  const action = playing ? (paused ? t.score.resumeAudio : t.score.pauseAudio) : ariaLabel;
  return (
    <button
      type="button"
      className="score-block-play no-print"
      data-active={playing || undefined}
      onClick={() => onPlay(id, text, hints, undefined, chunks)}
      aria-label={`${action}: ${label}`}
      aria-pressed={playing && !paused}
      aria-busy={loading}
    >
      {loading ? (
        <Loader2 size={11} className="animate-spin" />
      ) : playing && !paused ? (
        <Pause size={11} />
      ) : (
        <Play size={11} />
      )}
      <span>{label}</span>
    </button>
  );
}

function Line({
  group,
  groupId,
  layers,
  showPlay,
  onPlayGroup,
  playing,
  loading,
  paused,
  blockActive,
  current,
  unavailable,
  previousText,
}: {
  group: ScoreGroup;
  groupId: string;
  layers: ScoreLayers;
  showPlay: boolean;
  unavailable: boolean;
  /** Last token of the group before this one, to tell a name from a sentence start. */
  previousText?: string;
  onPlayGroup?: (
    id: string,
    text: string,
    hints?: string[],
    prosody?: TtsProsody,
    chunks?: PlaybackChunk[],
  ) => void;
  playing: boolean;
  loading: boolean;
  paused: boolean;
  blockActive: boolean;
  /** The voice is speaking this line (inside a block that is playing). */
  current: boolean;
}) {
  const { t, lang } = useLang();
  const text = group.tokens.map((token) => token.text).join(" ");
  const cues = tokenCues(group, layers, previousText);
  const chars = group.tokens.reduce((sum, token) => sum + token.text.length, 0) + Math.max(0, group.tokens.length - 1);
  return (
    <div
      role="listitem"
      className={clsx(
        "score-line",
        playing && "score-line--playing",
        blockActive && "score-line--block-active",
        current && "score-line--current",
        chars >= 52 && "score-line--xlong",
        chars >= 43 && chars < 52 && "score-line--long",
        chars >= 34 && chars < 43 && "score-line--dense",
      )}
      // Set on this line only. aria-current is not a live region, so moving it
      // from line to line announces nothing; it is read when a screen-reader
      // user walks the list.
      aria-current={current ? "true" : undefined}
      data-pause={layers.pauses ? group.pause : "none"}
      data-tokens={group.tokens.length}
      data-chars={chars}
    >
      {showPlay && onPlayGroup ? (
        <button
          type="button"
          className="score-play no-print"
          data-active={playing}
          onClick={() => onPlayGroup(groupId, text, ttsLinkHints([group]), prosodyFromGroup(group))}
          aria-label={playing ? (paused ? t.score.resumeLine : t.score.pauseLine) : t.score.hearLine}
          aria-pressed={playing && !paused}
          aria-busy={loading}
          lang={lang === "zh" ? "zh-CN" : "en"}
        >
          {loading ? (
            <Loader2 size={13} strokeWidth={2.2} className="animate-spin" />
          ) : playing && !paused ? (
            <Pause size={13} strokeWidth={2.2} />
          ) : (
            <Play size={13} strokeWidth={2.2} className="ml-px" />
          )}
        </button>
      ) : null}
      <span className="score-line-text">
      {(() => {
        const tokens = group.tokens;
        const noSpaceBefore = (index: number) => index < tokens.length && cues[index].join;
        const runs: number[][] = [];
        let cursor = 0;
        while (cursor < tokens.length) {
          const run = [cursor];
          while (
            layers.links &&
            cues[run[run.length - 1]].link &&
            run[run.length - 1] < tokens.length - 1
          ) {
            run.push(run[run.length - 1] + 1);
          }
          runs.push(run);
          cursor = run[run.length - 1] + 1;
        }

        return runs.map((run, runIndex) => {
          const lastIndex = run[run.length - 1];
          const isLastRun = lastIndex === tokens.length - 1;
          const linked = run.length > 1;
          return (
            <Fragment key={`run-${runIndex}`}>
              <span className={clsx("score-run", linked && "score-run--linked", isLastRun && "score-tail")}>
                {run.map((tokenIndex, position) => {
                  const token = tokens[tokenIndex];
                  const cue = cues[tokenIndex];
                  const stress = cue.emphasis || cue.anchor ? 2 : cue.weak ? 0 : 1;
                  const linkVisible = cue.link !== null;
                  return (
                    <Fragment key={token.i}>
                      {cue.join ? (
                        <>
                          <span className="sr-only"> </span>
                          <span className="score-join-mark" aria-hidden="true">
                            <svg viewBox="0 0 16 10" fill="none">
                              <path d="M1 2 C 5 9, 11 9, 15 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                            </svg>
                          </span>
                        </>
                      ) : null}
                      <span
                        className={clsx(
                          "score-token",
                          isPunctuationToken(token.text) && "score-token--punct",
                          cue.join && "score-token--joined",
                          cue.anchor && "score-token--anchor",
                        )}
                        data-stress={stress}
                        data-nucleus={cue.nucleus ? "true" : undefined}
                        data-link={linkVisible ? "true" : undefined}
                        data-joined={cue.join ? "true" : undefined}
                        data-contour={cue.contour ? "true" : undefined}
                        data-anchor={cue.anchor ? "true" : undefined}
                        title={tokenTitle(token, cue.join, t.score.joined)}
                      >
                        {cue.peak ? renderPeak(token) : token.text}
                        {cue.contour ? <ToneContour tone={group.tone} /> : null}
                      </span>
                      {cue.link ? <LinkArc type={cue.link} hint={token.linkHint} /> : null}
                      {position < run.length - 1 && !noSpaceBefore(tokenIndex + 1) ? " " : null}
                    </Fragment>
                  );
                })}
                {isLastRun && isUncertain(group) ? (
                  <span
                    className="score-uncertain"
                    title={t.score.uncertain}
                    role="img"
                    aria-label={t.score.uncertain}
                  >
                    ?
                  </span>
                ) : null}
                {isLastRun && unavailable ? (
                  // Same marker as an uncertain reading, with "!": this line's
                  // reference audio was skipped during continuous playback.
                  <span
                    className="score-uncertain score-unavailable no-print"
                    title={t.score.unavailableLine}
                    role="img"
                    aria-label={t.score.unavailableLine}
                  >
                    !
                  </span>
                ) : null}
              </span>
              {!isLastRun && !noSpaceBefore(lastIndex + 1) ? " " : null}
            </Fragment>
          );
        });
      })()}
      </span>
    </div>
  );
}

export function ScoreView({
  score,
  layers = DEFAULT_LAYERS,
  size = "md",
  showPlay = false,
  playingGroup,
  loadingGroup,
  paused = false,
  activeParagraph = null,
  currentLine = null,
  unavailableLines,
  fullLineProsody = false,
  onPlayGroup,
  className,
}: ScoreViewProps) {
  const { t, lang } = useLang();
  return (
    <div
      lang="en"
      className={clsx(
        "score",
        size === "sm" && "score--sm",
        size === "lg" && "score--lg",
        showPlay && "score--gutter",
        className,
      )}
    >
      {score.paragraphs.map((paragraph, paragraphIndex) => {
        const units = speechUnits(paragraph);
        const paragraphCurrent =
          activeParagraph === paragraph.index || playingGroup === `para-${paragraph.index}`;
        return (
          <div
            id={`score-paragraph-${paragraph.index}`}
            className="score-para"
            data-current={paragraphCurrent ? "true" : undefined}
            key={paragraph.index}
          >
            {showPlay && onPlayGroup ? (
              <div
                className="score-para-actions no-print"
                role="group"
                aria-label={t.score.listenOptions}
                lang={lang === "zh" ? "zh-CN" : "en"}
              >
                <BlockPlay
                  id={`para-${paragraph.index}`}
                  text={paragraph.text}
                  label={lang === "zh" ? `第 ${paragraphIndex + 1} 段` : `Paragraph ${paragraphIndex + 1}`}
                  ariaLabel={t.score.hearParagraph}
                  playing={playingGroup === `para-${paragraph.index}`}
                  loading={loadingGroup === `para-${paragraph.index}`}
                  paused={paused}
                  hints={ttsLinkHints(paragraph.groups)}
                  chunks={paragraphChunks(paragraph, fullLineProsody)}
                  onPlay={onPlayGroup}
                />
                {units.length > 1
                  ? units.map((unit) => (
                      <BlockPlay
                        key={unit.id}
                        id={unit.id}
                        text={unit.text}
                        label={
                          lang === "zh"
                            ? unit.firstSentence === unit.lastSentence
                              ? `第 ${unit.firstSentence + 1} 句`
                              : `第 ${unit.firstSentence + 1}–${unit.lastSentence + 1} 句`
                            : unit.firstSentence === unit.lastSentence
                              ? `Sentence ${unit.firstSentence + 1}`
                              : `Sentences ${unit.firstSentence + 1}–${unit.lastSentence + 1}`
                        }
                        ariaLabel={t.score.hearUnit}
                        playing={playingGroup === unit.id}
                        loading={loadingGroup === unit.id}
                        paused={paused}
                        hints={ttsLinkHints(paragraph.groups.slice(unit.startGroup, unit.endGroup + 1))}
                        chunks={passageChunks(
                          paragraph.groups.slice(unit.startGroup, unit.endGroup + 1),
                          paragraph.index,
                          unit.startGroup,
                          fullLineProsody,
                        )}
                        onPlay={onPlayGroup}
                      />
                    ))
                  : null}
              </div>
            ) : null}
            <div role="list" aria-current={paragraphCurrent ? "true" : undefined}>
            {paragraph.groups.map((group, groupIndex) => {
              const id = `${paragraph.index}-${groupIndex}`;
              const paraId = `para-${paragraph.index}`;
              const activeUnit = units.find((unit) => unit.id === playingGroup);
              const blockActive =
                playingGroup === id ||
                playingGroup === paraId ||
                activeParagraph === paragraph.index ||
                Boolean(
                  activeUnit &&
                    groupIndex >= activeUnit.startGroup &&
                    groupIndex <= activeUnit.endGroup,
                );
              return (
                <Line
                  key={id}
                  group={group}
                  groupId={id}
                  layers={layers}
                  showPlay={showPlay}
                  onPlayGroup={onPlayGroup}
                  playing={playingGroup === id}
                  loading={loadingGroup === id}
                  paused={paused}
                  blockActive={blockActive}
                  current={blockActive && currentLine === id}
                  unavailable={unavailableLines?.has(id) ?? false}
                  previousText={
                    groupIndex > 0 ? paragraph.groups[groupIndex - 1].tokens.at(-1)?.text : undefined
                  }
                />
              );
            })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
