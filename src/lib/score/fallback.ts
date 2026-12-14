import { findNucleus, isFunctionWord, isPunctuationToken, isWeakable } from "./lexicon";
import type { Pause, ScoreGroup, ScoreToken, Tone } from "./types";
import type { LinkType } from "./types";

const BREAK_AFTER = /[.!?…]["'”’)\]]*$/;
const SOFT_BREAK = /[,;:—]["'”’)\]]*$/;
const VOWEL_START = /^[aeiou]/i;
const CONSONANT_END = /[bcdfghjklmnpqrstvwxz]$/i;

function chooseTone(text: string, index: number, total: number): Tone {
  if (/\?["'”’)\]]*$/.test(text)) return "rise";
  if (/[,;]["'”’)\]]*$/.test(text)) return index % 2 === 0 ? "fall-rise" : "level";
  if (/:["'”’)\]]*$/.test(text)) return "level";
  if (index === total - 1) return "fall";
  return index % 3 === 1 ? "level" : "fall";
}

function choosePause(text: string): Pause {
  if (/[.!?…]["'”’)\]]*$/.test(text)) return "breath";
  if (/[,;:—]["'”’)\]]*$/.test(text)) return "micro";
  return "none";
}

function linkBetween(a: string, b: string): LinkType | undefined {
  if (BREAK_AFTER.test(a) || SOFT_BREAK.test(a)) return undefined;
  const left = a.toLowerCase().replace(/[^a-z']+$/, "");
  const right = b.toLowerCase().replace(/^[^a-z]+/, "");
  if (!left || !right) return undefined;
  if (/(t|d)$/.test(left) && /^y/.test(right)) return "coalescence";
  if (CONSONANT_END.test(left) && left.at(-1) === right.at(0)) return "gemination";
  if (/r$/.test(left) && VOWEL_START.test(right)) return "rlink";
  if (/(?:re)$/.test(left) && VOWEL_START.test(right)) return "rlink";
  if (CONSONANT_END.test(left) && VOWEL_START.test(right)) return "liaison";
  if (/(?:t|d|s|z)$/.test(left) && /^(y|you|your)/.test(right)) return "coalescence";
  return undefined;
}

function decideBreaks(texts: string[]): number[] {
  const ends: number[] = [];
  let start = 0;
  for (let i = 0; i < texts.length; i += 1) {
    const text = texts[i];
    const length = i - start + 1;
    const next = texts[i + 1];
    const hard = BREAK_AFTER.test(text);
    const soft = SOFT_BREAK.test(text);
    const discourse =
      !!next &&
      /^(and|but|so|because|which|that|who|when|if|or|then|now|well|actually|look|okay)[,;:]?$/i.test(
        next,
      );
    const tooLong = length >= 15;
    const canBreak =
      !next ||
      hard ||
      (soft && length >= 3) ||
      (discourse && length >= 4) ||
      (tooLong && !isFunctionWord(text));
    if (canBreak) {
      let end = i;
      // Never strand a function word at the end of a line.
      while (end > start && isFunctionWord(texts[end]) && !hard) {
        end -= 1;
      }
      if (end >= start) {
        ends.push(end);
        start = end + 1;
        i = end;
      }
    }
  }
  if (start < texts.length) ends.push(texts.length - 1);
  return ends;
}

/**
 * Deterministic, offline annotation used when the model fails or returns
 * unusable JSON. It is deliberately conservative: legible groups, clear
 * nuclei, only high-confidence links.
 */
export function fallbackGroups(texts: string[]): ScoreGroup[] {
  const rawEnds = decideBreaks(texts);
  const ends: number[] = [];
  let cursor = 0;
  for (const end of rawEnds) {
    let start = cursor;
    while (end - start + 1 > 8) {
      let split = start + 7;
      while (split > start + 2 && isFunctionWord(texts[split])) split -= 1;
      ends.push(split);
      start = split + 1;
    }
    ends.push(end);
    cursor = end + 1;
  }
  const groups: ScoreGroup[] = [];
  let start = 0;

  for (const end of ends) {
    const tokens: ScoreToken[] = texts.slice(start, end + 1).map((text, idx) => ({
      i: idx,
      text,
      stress: isPunctuationToken(text) ? 0 : isWeakable(text) ? 0 : 1,
    }));
    const globalNucleus = findNucleus(texts.map((text) => ({ text })), start, end);
    const nucleus = Math.max(0, globalNucleus - start);
    tokens[nucleus].stress = 2;

    let links = 0;
    for (let j = 0; j < tokens.length - 1 && links < 2; j += 1) {
      const type = linkBetween(tokens[j].text, tokens[j + 1].text);
      if (type) {
        tokens[j].link = type;
        links += 1;
      }
    }

    groups.push({
      tokens,
      nucleus,
      tone: chooseTone(tokens[tokens.length - 1].text, groups.length, ends.length),
      pause: choosePause(tokens[tokens.length - 1].text),
    });
    start = end + 1;
  }

  return groups;
}
