"use client";

import { Fragment } from "react";
import { clsx } from "clsx";
import type { ParagraphScore, Score, ScoreGroup, ScoreToken } from "@/lib/score/types";
import type { ScoreLayers } from "@/lib/score/layers";
import { isPunctuationToken } from "@/lib/score/lexicon";
import { isUncertain, tokenCues } from "@/lib/score/cues";
import { sentenceLines, type SentenceLine } from "@/lib/score/sentence-lines";
import { useLang } from "@/lib/i18n";
import { LinkArc } from "@/components/score/link-arc";
import { ToneContour } from "@/components/score/tone-contour";

interface TeleprompterScriptProps {
  score: Score;
  layers: ScoreLayers;
  playingGroup: string | null;
  activeParagraph: number | null;
  /** Id (`${paragraph}-${group}`) of the group the voice is speaking now. */
  currentLine: string | null;
}

function renderPeak(token: ScoreToken) {
  if (!token.peak) return token.text;
  const at = token.text.toLowerCase().indexOf(token.peak.toLowerCase());
  if (at === -1) return token.text;
  return (
    <>
      {token.text.slice(0, at)}
      <span className="score-peak">{token.text.slice(at, at + token.peak.length)}</span>
      {token.text.slice(at + token.peak.length)}
    </>
  );
}

function tokenTitle(token: ScoreToken, joined: boolean, joinedLabel: string): string | undefined {
  const parts: string[] = [];
  if (joined && token.joinHint) parts.push(`${joinedLabel}: “${token.joinHint}”`);
  if (token.say) parts.push(`sounds like “${token.say}”`);
  if (token.link && token.linkHint) parts.push(`link: ${token.linkHint}`);
  return parts.length ? parts.join(" · ") : undefined;
}

/** One sense group as inline text, with the same token marks as the score view. */
function GroupText({
  group,
  groupId,
  layers,
  previousText,
}: {
  group: ScoreGroup;
  groupId: string;
  layers: ScoreLayers;
  previousText?: string;
}) {
  const { t } = useLang();
  const tokens = group.tokens;
  const cues = tokenCues(group, layers, previousText);
  const noSpaceBefore = (index: number) => index < tokens.length && cues[index].join;

  // Linked words form one unbreakable run so the arc never spans a line break.
  const runs: number[][] = [];
  let cursor = 0;
  while (cursor < tokens.length) {
    const run = [cursor];
    while (layers.links && cues[run[run.length - 1]].link && run[run.length - 1] < tokens.length - 1) {
      run.push(run[run.length - 1] + 1);
    }
    runs.push(run);
    cursor = run[run.length - 1] + 1;
  }

  return (
    <span className="tp-group" data-group={groupId} data-pause={layers.pauses ? group.pause : "none"}>
      {runs.map((run, runIndex) => {
        const lastIndex = run[run.length - 1];
        const isLastRun = lastIndex === tokens.length - 1;
        return (
          <Fragment key={`run-${runIndex}`}>
            <span className={clsx("score-run", run.length > 1 && "score-run--linked", isLastRun && "score-tail")}>
              {run.map((tokenIndex, position) => {
                const token = tokens[tokenIndex];
                const cue = cues[tokenIndex];
                const stress = cue.emphasis || cue.anchor ? 2 : cue.weak ? 0 : 1;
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
                      data-weak={cue.weak ? "true" : undefined}
                      data-join={cue.join ? "true" : undefined}
                      data-link={cue.link !== null ? "true" : undefined}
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
                <span className="score-uncertain" title={t.score.uncertain} role="img" aria-label={t.score.uncertain}>
                  ?
                </span>
              ) : null}
            </span>
            {!isLastRun && !noSpaceBefore(lastIndex + 1) ? " " : null}
          </Fragment>
        );
      })}
    </span>
  );
}

function SentenceRow({
  paragraph,
  line,
  layers,
  blockActive,
  current,
}: {
  paragraph: ParagraphScore;
  line: SentenceLine;
  layers: ScoreLayers;
  blockActive: boolean;
  current: boolean;
}) {
  const groups = paragraph.groups.slice(line.startGroup, line.endGroup + 1);
  const last = groups[groups.length - 1];
  return (
    <div
      role="listitem"
      className={clsx(
        "score-line tp-sentence",
        blockActive && "score-line--block-active",
        current && "score-line--current",
      )}
      aria-current={current ? "true" : undefined}
      data-sentence={`${paragraph.index}-${line.startGroup}`}
      data-pause={layers.pauses ? last.pause : "none"}
    >
      {groups.map((group, offset) => {
        const groupIndex = line.startGroup + offset;
        return (
          <Fragment key={groupIndex}>
            {offset > 0 ? (
              // A breath between sense groups: a faint rule, then a real space
              // so the browser can still wrap here. The rule stays at the end
              // of a wrapped line rather than opening the next one.
              <>
                <span className="tp-breath" aria-hidden="true" />{" "}
              </>
            ) : null}
            <GroupText
              group={group}
              groupId={`${paragraph.index}-${groupIndex}`}
              layers={layers}
              previousText={groupIndex > 0 ? paragraph.groups[groupIndex - 1].tokens.at(-1)?.text : undefined}
            />
          </Fragment>
        );
      })}
    </div>
  );
}

/** The teleprompter's script: one sentence per line, its sense groups read on in sequence. */
export function TeleprompterScript({ score, layers, playingGroup, activeParagraph, currentLine }: TeleprompterScriptProps) {
  return (
    <div lang="en" className="score score--lg tp-score tp-script">
      {score.paragraphs.map((paragraph) => {
        const blockActive = activeParagraph === paragraph.index || playingGroup === `para-${paragraph.index}`;
        const [currentParagraph, currentGroup] = (currentLine ?? "").split("-").map(Number);
        return (
          <div
            id={`score-paragraph-${paragraph.index}`}
            className="score-para"
            data-current={blockActive ? "true" : undefined}
            key={paragraph.index}
          >
            <div role="list" aria-current={blockActive ? "true" : undefined}>
              {sentenceLines(paragraph).map((line) => (
                <SentenceRow
                  key={line.startGroup}
                  paragraph={paragraph}
                  line={line}
                  layers={layers}
                  blockActive={blockActive}
                  current={
                    blockActive &&
                    currentParagraph === paragraph.index &&
                    currentGroup >= line.startGroup &&
                    currentGroup <= line.endGroup
                  }
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
