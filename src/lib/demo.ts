import { buildScore } from "./score/assemble";
import type { LinkType, Pause, ScoreGroup, ScoreToken, Tone } from "./score/types";

interface GroupSpec {
  nucleus: number;
  tone: Tone;
  pause: Pause;
  weak?: number[];
  focus?: number[];
  peaks?: Record<number, string>;
  say?: Record<number, string>;
  links?: Record<number, LinkType>;
  hints?: Record<number, string>;
  joins?: number[];
  anchor?: number;
}

function makeGroup(texts: string[], spec: GroupSpec): ScoreGroup {
  const tokens: ScoreToken[] = texts.map((text, i) => {
    const stress = spec.focus?.includes(i) ? 2 : spec.weak?.includes(i) ? 0 : 1;
    return { i, text, stress: stress as 0 | 1 | 2 };
  });
  tokens[spec.nucleus].stress = 2;
  if (spec.anchor !== undefined) tokens[spec.anchor].stress = 2;
  for (const [key, peak] of Object.entries(spec.peaks ?? {})) {
    tokens[Number(key)].peak = peak;
  }
  for (const [key, say] of Object.entries(spec.say ?? {})) {
    tokens[Number(key)].say = say;
  }
  for (const index of spec.joins ?? []) {
    tokens[index].join = true;
    const previous = tokens[index - 1];
    if (previous) tokens[index].joinHint = `${previous.text.replace(/[.,;:!?…—"'”’)\]]+$/g, "")} ${tokens[index].text}`;
  }
  for (const [key, link] of Object.entries(spec.links ?? {})) {
    const i = Number(key);
    tokens[i].link = link;
    if (spec.hints?.[i]) tokens[i].linkHint = spec.hints[i];
  }
  return { tokens, nucleus: spec.nucleus, anchor: spec.anchor, tone: spec.tone, pause: spec.pause };
}

const introA = makeGroup(["Hi,", "I'm", "Maya,"], {
  nucleus: 2,
  tone: "fall-rise",
  pause: "micro",
  weak: [1],
  focus: [2],
});

const introB = makeGroup(["and", "I'm", "a", "senior", "finance", "major", "at", "NYU."], {
  nucleus: 7,
  anchor: 4,
  tone: "fall",
  pause: "breath",
  weak: [0, 1, 2, 6],
  focus: [7],
  peaks: { 3: "sen", 4: "fi", 5: "ma" },
  links: { 0: "liaison", 5: "rlink" },
  hints: { 0: "uh-nighm", 5: "may-jer-at" },
  joins: [2],
});

const bodyA = makeGroup(["Most", "of", "us", "can", "write", "the", "words."], {
  nucleus: 6,
  anchor: 4,
  tone: "fall",
  pause: "breath",
  weak: [1, 2, 3, 5],
  focus: [6],
  links: { 0: "liaison", 1: "liaison" },
  hints: { 0: "moh-stuv", 1: "uh-vus" },
});

const bodyB = makeGroup(["The", "hard", "part", "is", "the", "delivery."], {
  nucleus: 5,
  anchor: 1,
  tone: "fall",
  pause: "breath",
  weak: [0, 3, 4],
  focus: [5],
});

const bodyC = makeGroup(["We're", "not", "here", "to", "erase", "your", "accent;"], {
  nucleus: 6,
  tone: "fall-rise",
  pause: "micro",
  weak: [0, 2, 3, 5],
  focus: [6],
  links: { 5: "rlink" },
});

const bodyD = makeGroup(["we're", "here", "to", "shape", "the", "line."], {
  nucleus: 5,
  anchor: 3,
  tone: "fall",
  pause: "breath",
  weak: [0, 1, 2, 4],
  focus: [5],
});

export const DEMO_SCRIPT = `Hi, I'm Maya, and I'm a senior finance major at NYU. Most of us can write the words. The hard part is the delivery. We're not here to erase your accent; we're here to shape the line.`;

export const DEMO_SCORE = buildScore(
  [
    {
      index: 0,
      text: "Hi, I'm Maya, and I'm a senior finance major at NYU.",
      groups: [introA, introB],
      source: "ai",
    },
    {
      index: 1,
      text:
        "Most of us can write the words. The hard part is the delivery. We're not here to erase your accent; we're here to shape the line.",
      groups: [bodyA, bodyB, bodyC, bodyD],
      source: "ai",
    },
  ],
  "natural",
  "us",
);

export const GAP_SCORE = buildScore(
  [
    {
      index: 0,
      text: "Most of us can write the words.",
      groups: [bodyA],
      source: "ai",
    },
  ],
  "natural",
  "us",
);

export const GAP_PLAIN = "Most of us can write the words.";

export const HERO_SLIDES = [
  buildScore(
    [
      {
        index: 0,
        text: "Hi, I'm Maya, and I'm a senior finance major at NYU.",
        groups: [introA, introB],
        source: "ai",
      },
    ],
    "natural",
    "us",
  ),
  buildScore(
    [
      {
        index: 0,
        text: "Most of us can write the words. The hard part is the delivery.",
        groups: [bodyA, bodyB],
        source: "ai",
      },
    ],
    "natural",
    "us",
  ),
  buildScore(
    [
      {
        index: 0,
        text: "We're not here to erase your accent; we're here to shape the line.",
        groups: [bodyC, bodyD],
        source: "ai",
      },
    ],
    "natural",
    "us",
  ),
];
