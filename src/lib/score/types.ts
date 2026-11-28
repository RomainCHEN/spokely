export const TONES = ["fall", "rise", "fall-rise", "rise-fall", "level"] as const;
export type Tone = (typeof TONES)[number];

export const PAUSES = ["none", "micro", "breath", "beat"] as const;
export type Pause = (typeof PAUSES)[number];

export const LINK_TYPES = [
  "liaison",
  "glide",
  "rlink",
  "assimilation",
  "elision",
  "coalescence",
  "gemination",
] as const;
export type LinkType = (typeof LINK_TYPES)[number];

export const ACCENTS = ["us", "uk"] as const;
export type Accent = (typeof ACCENTS)[number];

export type Stress = 0 | 1 | 2;

export interface ScoreToken {
  /** Index inside its paragraph. */
  i: number;
  /** Exact token text, punctuation included. Never rewritten. */
  text: string;
  stress: Stress;
  /** Optional substring of `text` carrying the primary syllable. */
  peak?: string;
  /** Optional readable respelling, e.g. "d'ya". */
  say?: string;
  /** Salient connected-speech join with the next token. */
  link?: LinkType;
  linkHint?: string;
  /** Attach this token to the previous token with no visual space. */
  join?: boolean;
  /** Readable joined form for the tooltip, e.g. "I'm a". */
  joinHint?: string;
}

export interface ScoreGroup {
  tokens: ScoreToken[];
  /** Index of the nucleus token, local to this group. */
  nucleus: number;
  /** Optional earlier secondary prominence (anchor/onset), local to this group. */
  anchor?: number;
  tone: Tone;
  pause: Pause;
  /** Model confidence that this is a natural reading, 0–1. */
  confidence?: number;
}

export interface ParagraphScore {
  index: number;
  /** Source paragraph index; chunks from one source paragraph share it. */
  paragraph?: number;
  text: string;
  groups: ScoreGroup[];
  source: "ai" | "fallback";
  warning?: string;
}

export interface ScoreStats {
  words: number;
  groups: number;
  paragraphs: number;
  estimatedSeconds: number;
}

export interface Score {
  version: 1;
  preset: string;
  accent: Accent;
  createdAt: string;
  paragraphs: ParagraphScore[];
  stats: ScoreStats;
}

export const LINK_LABELS: Record<LinkType, string> = {
  liaison: "linking",
  glide: "glide",
  rlink: "linking r",
  assimilation: "assimilation",
  elision: "elision",
  coalescence: "coalescence",
  gemination: "merged",
};

export const TONE_LABELS: Record<Tone, string> = {
  fall: "falling",
  rise: "rising",
  "fall-rise": "fall–rise",
  "rise-fall": "rise–fall",
  level: "level",
};

export const PAUSE_LABELS: Record<Pause, string> = {
  none: "no pause",
  micro: "micro pause",
  breath: "breath",
  beat: "beat",
};
