import { endsSentence } from "./speech-units";
import { splitSentences } from "./tokenize";
import type { ParagraphScore, ScoreGroup } from "./types";

/** One printed line of the score: the thought groups of one sentence or one `;`/`:` clause. */
export interface SentenceLine {
  paragraphIndex: number;
  startGroup: number;
  endGroup: number;
}

const CLAUSE_END = /[;:]["'”’)\]]*$/u;

function groupText(group: ScoreGroup): string {
  return group.tokens.map((token) => token.text).join(" ");
}

/** Character offsets in `text` where a sentence found by the English sentence segmenter ends. */
function sentenceEnds(text: string): Set<number> {
  const ends = new Set<number>();
  let cursor = 0;
  for (const sentence of splitSentences(text)) {
    const at = text.indexOf(sentence, cursor);
    if (at === -1) throw new Error(`sentence segment not found in paragraph text: ${sentence}`);
    cursor = at + sentence.length;
    ends.add(cursor);
  }
  return ends;
}

/**
 * Groups the thought groups of a paragraph into sentence lines. A line closes
 * after a group whose last token ends a sentence (the segmenter puts a
 * boundary there and the token is not an abbreviation such as "Dr.") or ends
 * with a semicolon or colon. The paragraph end closes the last line, so text
 * without sentence punctuation is one line.
 */
export function sentenceLines(paragraph: ParagraphScore): SentenceLine[] {
  const texts = paragraph.groups.map(groupText);
  const ends = sentenceEnds(texts.join(" "));
  const lines: SentenceLine[] = [];
  let offset = 0;
  let start = 0;
  paragraph.groups.forEach((group, index) => {
    offset += texts[index].length;
    const last = group.tokens.at(-1)?.text ?? "";
    const closes =
      index === paragraph.groups.length - 1 ||
      (ends.has(offset) && endsSentence(group)) ||
      CLAUSE_END.test(last);
    if (closes) {
      lines.push({ paragraphIndex: paragraph.index, startGroup: start, endGroup: index });
      start = index + 1;
    }
    offset += 1;
  });
  return lines;
}
