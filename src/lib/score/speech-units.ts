import { isAbbreviation } from "./lexicon";
import type { ParagraphScore, ScoreGroup } from "./types";

export interface SentenceSpan {
  id: string;
  text: string;
  start: number;
  end: number;
}

export interface SpeechUnit {
  id: string;
  text: string;
  sentenceCount: number;
  firstSentence: number;
  lastSentence: number;
  startGroup: number;
  endGroup: number;
}

function groupText(group: ScoreGroup): string {
  return group.tokens.map((token) => token.text).join(" ");
}

/** Whether the group's last token ends a sentence; abbreviations such as "Dr." do not. */
export function endsSentence(group: ScoreGroup): boolean {
  const last = group.tokens[group.tokens.length - 1]?.text ?? "";
  const withoutClosers = last.replace(/[”"’')\]]+$/u, "");
  if (!/[.!?…。！？]$/u.test(withoutClosers)) return false;
  const stem = withoutClosers.replace(/[.!?…。！？]+$/u, "");
  return stem.length === 0 || !isAbbreviation(stem);
}

/** Split a run of scored groups into complete sentences using the token punctuation. */
export function sentenceSpans(paragraph: Pick<ParagraphScore, "index" | "groups">): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  let start = 0;
  paragraph.groups.forEach((group, index) => {
    if (!endsSentence(group) && index !== paragraph.groups.length - 1) return;
    const text = paragraph.groups
      .slice(start, index + 1)
      .map(groupText)
      .join(" ")
      .trim();
    if (text) {
      spans.push({
        id: `sentence-${paragraph.index}-${start}`,
        text,
        start,
        end: index,
      });
    }
    start = index + 1;
  });
  return spans;
}

/**
 * Playable units between a sentence and a paragraph: up to two adjacent
 * sentences, or roughly 240 characters. A one-sentence paragraph yields one
 * unit, which the UI can hide to avoid a duplicate control.
 */
export function speechUnits(paragraph: ParagraphScore): SpeechUnit[] {
  const sentences = sentenceSpans(paragraph);
  if (sentences.length <= 1) {
    const text = paragraph.text.trim() || sentences[0]?.text || "";
    return text
      ? [
          {
            id: `unit-${paragraph.index}-0`,
            text,
            sentenceCount: sentences.length || 1,
            firstSentence: 0,
            lastSentence: Math.max(0, sentences.length - 1),
            startGroup: 0,
            endGroup: Math.max(0, paragraph.groups.length - 1),
          },
        ]
      : [];
  }

  return sentenceUnitSpans(sentences).map((unit, index) => ({
    id: `unit-${paragraph.index}-${index}`,
    text: sentences
      .slice(unit.firstSentence, unit.lastSentence + 1)
      .map((sentence) => sentence.text)
      .join(" "),
    sentenceCount: unit.lastSentence - unit.firstSentence + 1,
    ...unit,
  }));
}

export interface SentenceUnitSpan {
  /** Index of the unit's first and last sentence in the sentences packed. */
  firstSentence: number;
  lastSentence: number;
  /** Index of the unit's first and last group in the groups the sentences were found in. */
  startGroup: number;
  endGroup: number;
}

/**
 * Packs sentences into playable units: up to two adjacent sentences, or
 * roughly 240 characters. A single sentence is one unit.
 */
export function sentenceUnitSpans(sentences: SentenceSpan[]): SentenceUnitSpan[] {
  const units: SentenceUnitSpan[] = [];
  let current: SentenceSpan[] = [];

  const flush = () => {
    if (!current.length) return;
    units.push({
      firstSentence: sentences.indexOf(current[0]),
      lastSentence: sentences.indexOf(current[current.length - 1]),
      startGroup: current[0].start,
      endGroup: current[current.length - 1].end,
    });
    current = [];
  };

  for (const sentence of sentences) {
    const nextLength = current.reduce((sum, item) => sum + item.text.length + 1, 0) + sentence.text.length;
    if (current.length >= 2 || (current.length > 0 && nextLength > 240)) flush();
    current.push(sentence);
  }
  flush();
  return units;
}
