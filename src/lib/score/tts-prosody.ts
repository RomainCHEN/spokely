import type { Pause, ScoreGroup, Tone } from "./types";
import { bareWord } from "./lexicon";

export interface TtsProsody {
  nucleus?: string[];
  anchor?: string[];
  weak?: string[];
  tone?: Tone;
  pause?: Pause;
}

const MAX_WORD = 40;
const MAX_WEAK = 12;

function clean(text: string): string {
  return bareWord(text).slice(0, MAX_WORD);
}

export function prosodyFromGroup(group: ScoreGroup): TtsProsody {
  const nucleus = group.tokens[group.nucleus]?.text;
  const anchor = group.anchor !== undefined ? group.tokens[group.anchor]?.text : undefined;
  const nucleusWord = nucleus ? clean(nucleus) : "";
  const anchorWord = anchor ? clean(anchor) : "";
  const weak = group.tokens
    .filter((token) => token.stress === 0)
    .map((token) => clean(token.text))
    .filter(Boolean)
    .slice(0, MAX_WEAK);

  return {
    nucleus: nucleusWord ? [nucleusWord] : undefined,
    anchor: anchorWord ? [anchorWord] : undefined,
    weak: weak.length ? weak : undefined,
    tone: group.tone,
    pause: group.pause,
  };
}

const TONE_CLAUSE: Record<Tone, string> = {
  fall: "End this line with a falling pitch, like closing a statement.",
  rise: "End this line with a rising pitch, like holding the floor.",
  "fall-rise": "End this line with a fall-rise, implying there is more to come.",
  "rise-fall": "End this line with a rise-fall, as if surprised or strongly evaluating.",
  level: "Keep this line on a level, non-final pitch.",
};

const PAUSE_CLAUSE: Record<Pause, string> = {
  none: "",
  micro: "Finish the line with a small micro pause.",
  breath: "Finish the line with a natural breath.",
  beat: "Finish the line with a short dramatic beat.",
};

/**
 * Best-effort delivery instructions for the voice. MiMo exposes no determinism
 * controls and does not reliably honor per-word stress across repeated calls,
 * so this is a nudge rather than a guarantee; pause timing is enforced
 * separately at playback time.
 */
export function buildProsodyClause(prosody?: TtsProsody): string {
  if (!prosody) return "";
  const clauses: string[] = [];
  if (prosody.nucleus?.length) clauses.push(`Give the strongest stress to: ${prosody.nucleus.join(", ")}.`);
  if (prosody.anchor?.length) clauses.push(`Give a lighter secondary stress to: ${prosody.anchor.join(", ")}.`);
  if (prosody.weak?.length) {
    clauses.push(`Say these quickly and lightly, almost swallowed: ${prosody.weak.join(", ")}.`);
  }
  if (prosody.tone) clauses.push(TONE_CLAUSE[prosody.tone]);
  if (prosody.pause && PAUSE_CLAUSE[prosody.pause]) clauses.push(PAUSE_CLAUSE[prosody.pause]);
  return clauses.join(" ");
}
