import { isAbbreviation } from "./lexicon";
import type { ParagraphScore } from "./types";

export interface SentenceLine {
  paragraphIndex: number;
  startGroup: number;
  endGroup: number;
}

const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

/**
 * Sentence boundaries (end offsets into `text`) found by Intl.Segmenter.
 * ICU breaks after every period, so a segment that ends in an abbreviation
 * such as "Dr." or "U.S." is joined to the next one.
 */
function sentenceEnds(text: string): number[] {
  const ends: number[] = [];
  for (const { segment, index } of segmenter.segment(text)) {
    const lastWord = segment.trimEnd().split(/\s+/).at(-1) ?? "";
    if (/\.["'”’)\]]*$/u.test(lastWord) && isAbbreviation(lastWord.replace(/["'”’)\]]+$/u, ""))) continue;
    ends.push(index + segment.trimEnd().length);
  }
  return ends;
}

/**
 * Groups the paragraph's sense groups into sentences, in order. A sentence
 * always holds whole groups: a boundary that falls inside a group closes the
 * sentence after that group. The last sentence ends at the last group even
 * without closing punctuation.
 */
export function sentenceLines(paragraph: ParagraphScore): SentenceLine[] {
  const groups = paragraph.groups;
  if (!groups.length) return [];

  const starts: number[] = [];
  const parts: string[] = [];
  let offset = 0;
  for (const group of groups) {
    const text = group.tokens.map((token) => token.text).join(" ");
    starts.push(offset);
    parts.push(text);
    offset += text.length + 1;
  }
  const ends = sentenceEnds(parts.join(" "));

  const lines: SentenceLine[] = [];
  let startGroup = 0;
  let boundary = 0;
  for (let index = 0; index < groups.length; index += 1) {
    const groupEnd = starts[index] + parts[index].length;
    let closes = index === groups.length - 1;
    while (boundary < ends.length && ends[boundary] <= starts[index]) boundary += 1;
    while (boundary < ends.length && ends[boundary] <= groupEnd) {
      closes = true;
      boundary += 1;
    }
    if (!closes) continue;
    lines.push({ paragraphIndex: paragraph.index, startGroup, endGroup: index });
    startGroup = index + 1;
  }
  return lines;
}
