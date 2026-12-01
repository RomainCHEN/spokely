import { describe, expect, it } from "vitest";
import { compareTranscript, comparableWords } from "@/lib/speech-verify";

/**
 * Real MiMo ASR transcripts recorded on 2026-12-01: [id, text sent to TTS,
 * what ASR heard in the returned clip, whether the clip said the text].
 */
const PREFIX = "Hi, I'm Maya, and I'm a senior finance major at ";
const NYU = `${PREFIX}N.Y.U.`;
const TORONTO = `${PREFIX}Toronto.`;

const REAL_TRANSCRIPTS: [string, string, string, boolean][] = [
  // Acronym investigation.
  ["none-1", NYU, `${PREFIX}NYU.`, true],
  ["toronto-1", TORONTO, `${PREFIX}Toronto.`, true],
  ["toronto-2", TORONTO, `${PREFIX}Toronto.`, true],
  ["nyu-1", NYU, `${PREFIX}N-N-NY1DU.`, false],
  ["nyu-2", NYU, `${PREFIX}NYU. I am parroted.`, false],
  ["current-1", NYU, `${PREFIX}NDTY Yesterhere.`, false],
  ["dotted-1", NYU, `${PREFIX}N1U.`, false],
  ["none-2", NYU, `${PREFIX}N Y Y U.`, false],
  // Earlier clips that were played and accepted as good, except talk-0,
  // whose audio says its sentence twice.
  ["demo-0", NYU, "Hi, I'm Maya, and I'm a senior finance major at NYU.", true],
  ["demo-1", "Most of us can write the words.", "Most of us can write the words.", true],
  ["demo-2", "The hard part is the delivery.", "The hard part is the delivery.", true],
  [
    "demo-3",
    "We're not here to erase your accent; we're here to shape the line.",
    "We're not here to erase your accent. We're here to shape the line.",
    true,
  ],
  [
    "talk-0",
    "I want to start with a question.",
    "I want to start with a question. I want to start with a question.",
    false,
  ],
  [
    "talk-1",
    "Why do some non-native speakers sound completely convincing in a meeting, while others, with better grammar, get interrupted?",
    "Why do some non-native speakers sound completely convincing in a meeting, while others with better grammar get interrupted?",
    true,
  ],
  [
    "talk-2",
    "A team I worked with spent three years listening.",
    "A team I worked with spent three years listening.",
    true,
  ],
  [
    "talk-3",
    "They recorded four hundred presentations, and we asked listeners one question: how much effort did that take?",
    "They recorded four hundred presentations, and we asked listeners one question: How much effort did that take?",
    true,
  ],
  [
    "talk-4",
    "Prosody was part of the answer — not the whole answer.",
    "Prossity was part of the answer, not the whole answer.",
    true,
  ],
  [
    "talk-5",
    "It had to do with rhythm, with where the speaker paused, with which word they chose to land.",
    "It had to do with rhythm, with where the speaker paused, with which word they chose to land.",
    true,
  ],
  [
    "talk-6",
    "In other words, the delivery was one thing that did the convincing.",
    "In other words, the delivery was one thing that did the convincing.",
    true,
  ],
  ["talk-7", "So today,", "So today.", true],
  [
    "talk-8",
    "I'm going to show you how that delivery works, and how we can teach",
    "I'm gonna show you how that delivery works and how we can teach.",
    true,
  ],
  ["talk-9", "it in about ten minutes.", "It's in about ten minutes.", true],
];

describe("compareTranscript on real MiMo transcripts", () => {
  it.each(REAL_TRANSCRIPTS)("%s", (_id, sent, heard, clean) => {
    expect(compareTranscript(sent, heard).ok).toBe(clean);
  });

  it("separates every clean clip from every garbled one", () => {
    const results = REAL_TRANSCRIPTS.map(([, sent, heard, clean]) => ({ clean, ...compareTranscript(sent, heard) }));
    const clean = results.filter((result) => result.clean);
    const garbled = results.filter((result) => !result.clean);
    expect(clean.every((result) => result.errors === 0)).toBe(true);
    expect(Math.min(...garbled.map((result) => result.errors))).toBe(1);
  });
});

describe("comparableWords", () => {
  it("treats dotted, joined and spaced initialisms alike, and marks dotted ones strict", () => {
    expect(comparableWords("at N.Y.U.")).toEqual([
      { word: "at", strict: false },
      { word: "nyu", strict: true },
    ]);
    expect(comparableWords("at NYU").map((word) => word.word)).toEqual(["at", "nyu"]);
    expect(comparableWords("at N Y U").map((word) => word.word)).toEqual(["at", "nyu"]);
  });

  it("does not merge the words a and I into initialisms", () => {
    expect(comparableWords("I am a fan").map((word) => word.word)).toEqual(["i", "am", "a", "fan"]);
  });

  it("expands informal forms", () => {
    expect(comparableWords("I'm gonna go").map((word) => word.word)).toEqual(["i'm", "going", "to", "go"]);
  });
});

describe("compareTranscript", () => {
  it("counts inserted words, so a repeated or invented phrase is rejected", () => {
    const result = compareTranscript("We met at noon.", "We met at noon. We met at noon.");
    expect(result.errors).toBe(4);
    expect(result.ok).toBe(false);
  });

  it("counts dropped words", () => {
    expect(compareTranscript("We met at noon today.", "We met today.").ok).toBe(false);
  });

  it("never accepts an empty expected text", () => {
    expect(compareTranscript("", "").ok).toBe(false);
  });
});
