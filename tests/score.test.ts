import { describe, expect, it } from "vitest";
import { buildScore, buildStats, mergeParagraphs } from "@/lib/score/assemble";
import { fallbackGroups } from "@/lib/score/fallback";
import { DEFAULT_LAYERS } from "@/lib/score/layers";
import { auditGroups } from "@/lib/score/audit";
import { normalizePlan } from "@/lib/score/normalize";
import { groupChunks } from "@/lib/score/playback";
import { bareWord, isPlausibleLink, isPunctuationToken } from "@/lib/score/lexicon";
import { tokenizeScript } from "@/lib/score/tokenize";
import type { RawGroup } from "@/lib/score/schema";
import type { ScoreGroup } from "@/lib/score/types";

const flatten = (groups: ReturnType<typeof normalizePlan>["groups"]) =>
  groups.flatMap((group) => group.tokens.map((token) => token.text));

describe("score layers", () => {
  it("shows linking by default", () => {
    expect(DEFAULT_LAYERS.links).toBe(true);
  });
});

describe("tokenizeScript", () => {
  it("preserves words and punctuation exactly", () => {
    const script = "Hello, world.\n\nThis is a test.";
    const { chunks, words } = tokenizeScript(script);
    expect(chunks.flatMap((chunk) => chunk.tokens)).toEqual([
      "Hello,",
      "world.",
      "This",
      "is",
      "a",
      "test.",
    ]);
    expect(words).toBe(6);
  });

  it("splits a long paragraph at sentence boundaries", () => {
    const sentence = "This is a deliberately long sentence that should not become one giant chunk of text for the model.";
    const { chunks } = tokenizeScript(Array.from({ length: 8 }, () => sentence).join(" "));
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.tokens.length <= 100)).toBe(true);
  });
});

describe("normalizePlan", () => {
  it("covers every token exactly once", () => {
    const tokens = ["Hi", "I'm", "a", "senior", "finance", "major", "at", "NYU."];
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 3, join: [2], tone: "fall", pause: "micro" },
      { start: 5, end: 7, nucleus: 7, links: [{ from: 6, type: "liaison" }], tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(flatten(groups)).toEqual(tokens);
    expect(groups.map((group) => group.tokens.length).reduce((a, b) => a + b, 0)).toBe(tokens.length);
  });

  it("displays I'm + a as one unit without changing the token text", () => {
    const tokens = ["Hi", "I'm", "a", "senior", "major."];
    const raw: RawGroup[] = [{ start: 0, end: 4, nucleus: 3, join: [2], tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    const joined = groups.flatMap((group) => group.tokens).find((token) => token.join);
    expect(joined?.text).toBe("a");
    expect(joined?.joinHint).toBe("I'm a");
    expect(flatten(groups)).toEqual(tokens);
  });

  it("rejects an unnatural fusion such as have + a", () => {
    const tokens = ["We", "have", "a", "problem."];
    const raw: RawGroup[] = [{ start: 0, end: 3, nucleus: 3, join: [2], tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups.flatMap((group) => group.tokens).some((token) => token.join)).toBe(false);
  });



  it("flags a group that starts on a function word that belongs to the previous phrase", () => {
    const previous: ScoreGroup = {
      tokens: [
        { i: 0, text: "Take", stress: 1 },
        { i: 1, text: "control", stress: 2 },
      ],
      nucleus: 1,
      tone: "level",
      pause: "none",
    };
    const functionStart: ScoreGroup = {
      tokens: [
        { i: 0, text: "of", stress: 0 },
        { i: 1, text: "the", stress: 0 },
        { i: 2, text: "room.", stress: 2 },
      ],
      nucleus: 2,
      tone: "fall",
      pause: "breath",
    };
    expect(auditGroups([previous, functionStart])).toEqual(expect.arrayContaining(["group 2: starts on “of”"]));
  });

  it("fills real function-word links the model omitted", () => {
    const tokens = ["Take", "control", "of", "the", "room.", "Reword", "and", "rehearse."];
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 4, tone: "fall", pause: "breath" },
      { start: 5, end: 7, nucleus: 7, tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    const flat = groups.flatMap((group) => group.tokens);
    expect(flat.find((token) => token.text === "control")?.link).toBe("liaison");
    expect(flat.find((token) => token.text === "Reword")?.link).toBe("liaison");
  });

  it("keeps a plausible consonant-to-vowel link and drops an implausible one", () => {
    const tokens = ["We", "met", "at", "NYU.", "They", "pitch."];
    const raw: RawGroup[] = [
      { start: 0, end: 3, nucleus: 3, links: [{ from: 2, type: "liaison" }], tone: "fall", pause: "breath" },
      { start: 4, end: 5, nucleus: 5, links: [{ from: 4, type: "liaison" }], tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    const all = groups.flatMap((group) => group.tokens);
    expect(all[2].link).toBe("liaison");
    expect(all[4].link).toBeUndefined();
  });

  it("never leaves a group ending on a relative pronoun", () => {
    const tokens = ["I've", "been", "building", "a", "tool", "that", "helps", "students."];
    const raw: RawGroup[] = [
      { start: 0, end: 5, nucleus: 4, tone: "fall", pause: "none" },
      { start: 6, end: 7, nucleus: 7, tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups[0].tokens.at(-1)?.text).not.toBe("that");
    expect(flatten(groups)).toEqual(tokens);
  });

  it("moves the nucleus off a function word", () => {
    const tokens = ["most", "of", "us", "don't", "have", "a", "pronunciation", "problem."];
    const raw: RawGroup[] = [{ start: 0, end: 7, nucleus: 1, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups[0].tokens[groups[0].nucleus].text).toBe("problem.");
    expect(groups[0].tokens[groups[0].nucleus].stress).toBe(2);
  });

  it("keeps an optional anchor before the nucleus", () => {
    const tokens = ["I've", "been", "building", "a", "tool", "that", "helps", "students."];
    const raw: RawGroup[] = [{ start: 0, end: 7, nucleus: 7, anchor: 2, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups[0].anchor).toBe(2);
    expect(groups[0].tokens[2].stress).toBe(2);
  });

  it("drops an anchor that is a function word or sits after the nucleus", () => {
    const tokens = ["We", "have", "a", "rhythm", "problem."];
    const raw: RawGroup[] = [{ start: 0, end: 4, nucleus: 3, anchor: 1, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups[0].anchor).toBeUndefined();
    const tokens2 = ["We", "have", "a", "rhythm", "problem."];
    const raw2: RawGroup[] = [{ start: 0, end: 4, nucleus: 3, anchor: 4, tone: "fall", pause: "breath" }];
    expect(normalizePlan(raw2, tokens2).groups[0].anchor).toBeUndefined();
  });

  it("splits an over-long group into readable units", () => {
    const tokens = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: 19, nucleus: 19, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.every((group) => group.tokens.length <= 14)).toBe(true);
    expect(flatten(groups)).toEqual(tokens);
  });

  it("splits at a comma when the model swallows a clause boundary", () => {
    const tokens = ["Our", "words", "are", "right,", "but", "our", "music", "is", "off."];
    const raw: RawGroup[] = [{ start: 0, end: 8, nucleus: 8, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups.length).toBeGreaterThan(1);
    expect(groups[0].tokens.at(-1)?.text).toBe("right,");
    expect(flatten(groups)).toEqual(tokens);
  });
});

describe("fallbackGroups", () => {
  it("covers the text and never returns an empty group", () => {
    const tokens = "The quick brown fox jumps over the lazy dog and keeps running today.".split(" ");
    const groups = fallbackGroups(tokens);
    expect(flatten(groups)).toEqual(tokens);
    expect(groups.every((group) => group.tokens.length > 0)).toBe(true);
  });
});

describe("buildStats", () => {
  it("counts words and estimates duration", () => {
    const tokens = ["This", "is", "a", "short", "line."];
    const raw: RawGroup[] = [{ start: 0, end: 4, nucleus: 4, tone: "fall", pause: "breath" }];
    const groups = normalizePlan(raw, tokens).groups;
    const stats = buildStats([{ index: 0, text: tokens.join(" "), groups, source: "ai" }]);
    expect(stats.words).toBe(5);
    expect(stats.groups).toBe(1);
    expect(stats.estimatedSeconds).toBeGreaterThan(0);
  });
});


describe("adversarial text", () => {
  it("preserves curly quotes, em dashes, ellipses, and numbers", () => {
    const script = `“Don’t,” she said — “really?” 3.14... isn’t it 42?`;
    const { chunks } = tokenizeScript(script);
    expect(chunks.flatMap((chunk) => chunk.tokens)).toEqual(script.split(/\s+/));
  });

  it("treats a single unbreakable token as one group without changing it", () => {
    const token = "supercalifragilisticexpialidocious.";
    const { groups } = normalizePlan([{ start: 0, end: 0, nucleus: 0, tone: "fall", pause: "breath" }], [token]);
    expect(groups).toHaveLength(1);
    expect(groups[0].tokens[0].text).toBe(token);
  });

  it("returns an empty plan for an empty token list", () => {
    expect(normalizePlan([], []).groups).toEqual([]);
  });

  it("repairs out-of-range and overlapping model ranges", () => {
    const tokens = ["one", "two", "three", "four"];
    const groups = normalizePlan(
      [
        { start: -2, end: 1, nucleus: 0 },
        { start: 1, end: 99, nucleus: 2 },
      ],
      tokens,
    ).groups;
    expect(groups.flatMap((group) => group.tokens.map((token) => token.text))).toEqual(tokens);
  });
});


describe("prosody repair regressions", () => {
  it("does not strand a preposition before its object", () => {
    const tokens = ["What", "are", "you", "waiting", "for?", "That's", "what", "I'm", "afraid", "of."];
    const raw: RawGroup[] = [
      { start: 0, end: 3, nucleus: 3, tone: "fall", pause: "breath" },
      { start: 4, end: 9, nucleus: 8, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    for (let i = 0; i < groups.length - 1; i += 1) {
      expect(groups[i].tokens.at(-1)?.text).not.toBe("waiting");
      expect(groups[i + 1].tokens[0].text).not.toBe("for?");
    }
  });

  it("does not split a verb from its object pronoun", () => {
    const tokens = ["He", "told", "me,", "“I'll", "be", "there", "in", "five", "minutes.”"];
    const raw: RawGroup[] = [
      { start: 0, end: 1, nucleus: 1, tone: "fall", pause: "breath" },
      { start: 2, end: 8, nucleus: 8, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups.some((group) => group.tokens.at(-1)?.text === "told")).toBe(false);
  });

  it("does not split an adjective from its noun", () => {
    const tokens = ["but", "the", "idea", "of", "a", "new", "tune", "is", "far", "away."];
    const raw: RawGroup[] = [
      { start: 0, end: 5, nucleus: 3, tone: "rise", pause: "none" },
      { start: 6, end: 9, nucleus: 9, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    for (let i = 0; i < groups.length - 1; i += 1) {
      expect(!(groups[i].tokens.at(-1)?.text === "new" && groups[i + 1].tokens[0].text === "tune")).toBe(true);
    }
  });

  it("rejects false gemination and accepts a real one", () => {
    expect(isPlausibleLink("gemination", "because", "everyone")).toBe(false);
    expect(isPlausibleLink("gemination", "the", "emails")).toBe(false);
    expect(isPlausibleLink("gemination", "but", "the")).toBe(false);
    expect(isPlausibleLink("gemination", "good", "day")).toBe(true);
  });

  it("does not create a two-word group from a vocative comma", () => {
    const tokens = ["My", "mentor,", "Dr.", "Chen,", "used", "to", "say,"];
    const raw: RawGroup[] = [{ start: 0, end: 6, nucleus: 6, tone: "fall", pause: "breath" }];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups.length).toBeLessThanOrEqual(2);
    expect(groups.every((group) => group.tokens.length >= 3)).toBe(true);
  });

  it("protects the nucleus from an attributive adjective", () => {
    const tokens = ["It's", "a", "small", "team."];
    const raw: RawGroup[] = [{ start: 0, end: 3, nucleus: 2, tone: "fall", pause: "breath" }];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups[0].tokens[groups[0].nucleus].text).toBe("team.");
  });

  it("handles curly apostrophes and Unicode punctuation", () => {
    expect(bareWord("don’t")).toBe("don't");
    expect(isPunctuationToken("你好")).toBe(false);
    expect(isPunctuationToken("—")).toBe(true);
  });

  it("keeps the hard group cap after late moves", () => {
    const tokens = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu in that which of to and the a one two three".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 15, nucleus: 4, tone: "fall", pause: "breath" },
      { start: 16, end: 23, nucleus: 23, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups.every((group) => group.tokens.length <= 16)).toBe(true);
  });
});


describe("paragraph reconstruction", () => {
  it("merges annotation chunks back into source paragraphs", () => {
    const chunks = [
      { index: 0, paragraph: 0, text: "One two.", groups: [], source: "ai" as const },
      { index: 1, paragraph: 0, text: "Three four.", groups: [], source: "ai" as const },
      { index: 2, paragraph: 1, text: "Five six.", groups: [], source: "ai" as const },
    ];
    const merged = mergeParagraphs(chunks);
    expect(merged).toHaveLength(2);
    expect(merged[0].text).toBe("One two. Three four.");
    expect(merged[1].text).toBe("Five six.");
    const score = buildScore(chunks, "clear", "us");
    expect(score.stats.paragraphs).toBe(2);
  });
});


describe("second-round boundary regressions", () => {
  it("does not pull a subject across a sentence boundary", () => {
    const tokens = ["What", "are", "you", "waiting", "for?", "That", "is", "what", "I'm", "afraid", "of."];
    const raw: RawGroup[] = [
      { start: 0, end: 3, nucleus: 3, tone: "fall", pause: "breath" },
      { start: 4, end: 10, nucleus: 9, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups[0].tokens.at(-1)?.text).toBe("for?");
    expect(groups[1].tokens[0].text).toBe("That");
  });

  it("does not move a demonstrative pronoun across a sentence", () => {
    const tokens = ["I", "want", "this.", "It", "is", "good."];
    const raw: RawGroup[] = [
      { start: 0, end: 1, nucleus: 1, tone: "fall", pause: "breath" },
      { start: 2, end: 5, nucleus: 5, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups[0].tokens.at(-1)?.text).toBe("this.");
    expect(groups[1].tokens[0].text).toBe("It");
  });

  it("leaves no one-token tail on a long clause", () => {
    const tokens = "When the team finally shipped the feature that we had been arguing about for six weeks, nobody celebrated,".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: 6, tone: "fall", pause: "breath" }];
    const groups = normalizePlan(raw, tokens).groups;
    expect(Math.min(...groups.map((group) => group.tokens.length))).toBeGreaterThan(1);
    expect(groups.some((group) => group.tokens.length === 1)).toBe(false);
  });

  it("does not split a title from a name", () => {
    const tokens = ["My", "mentor,", "Dr.", "Chen,", "used", "to", "say,"];
    const raw: RawGroup[] = [{ start: 0, end: 6, nucleus: 6, tone: "fall", pause: "breath" }];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups.some((group) => group.tokens.at(-1)?.text === "Dr.")).toBe(false);
  });

  it("caps a group at nucleus plus one secondary peak", () => {
    const tokens = ["Do", "you", "really", "think", "this", "is", "enough?"];
    const raw: RawGroup[] = [{ start: 0, end: 6, nucleus: 6, anchor: 3, tone: "fall", pause: "breath" }];
    const group = normalizePlan(raw, tokens).groups[0];
    expect(group.tokens.filter((token) => token.stress === 2).length).toBeLessThanOrEqual(2);
    expect(group.tokens[3].stress).toBe(2);
    expect(group.tokens[2].stress).not.toBe(2);
  });

  it("rejects voiced/voiceless false gemination", () => {
    expect(isPlausibleLink("gemination", "has", "said")).toBe(false);
    expect(isPlausibleLink("gemination", "was", "sure")).toBe(false);
    expect(isPlausibleLink("gemination", "his", "sister")).toBe(false);
    expect(isPlausibleLink("gemination", "good", "day")).toBe(true);
  });

  it("moves a trailing how into its infinitival clause", () => {
    const tokens = ["I'm", "going", "to", "show", "you", "how", "to", "land", "the", "line."];
    const raw: RawGroup[] = [
      { start: 0, end: 5, nucleus: 3, tone: "fall", pause: "breath" },
      { start: 6, end: 9, nucleus: 9, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups.some((group) => group.tokens.at(-1)?.text === "how")).toBe(false);
  });
});

describe("forced-split boundaries", () => {
  const texts = (groups: ReturnType<typeof normalizePlan>["groups"]) =>
    groups.map((group) => group.tokens.map((token) => token.text).join(" "));
  const oneGroup = (tokens: string[]): RawGroup[] => [
    { start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" },
  ];

  it("keeps a verb with its object pronoun when an over-long group is split", () => {
    const tokens = "Tomorrow morning the new team will help them settle in quickly before the long meeting with the board starts.".split(" ");
    const groups = normalizePlan(oneGroup(tokens), tokens).groups;
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.some((group) => group.tokens.at(-1)?.text === "help")).toBe(false);
    expect(texts(groups).some((text) => text.includes("help them"))).toBe(true);
  });

  it("does not split a verb from a possessive her", () => {
    const tokens = "Next spring the whole family will meet her parents in Lisbon for a long weekend by the sea and the old harbour.".split(" ");
    const groups = normalizePlan(oneGroup(tokens), tokens).groups;
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.some((group) => ["meet", "her"].includes(group.tokens.at(-1)?.text ?? ""))).toBe(false);
  });

  it("keeps a noun-noun compound together when an over-long group is split", () => {
    const tokens = "Last quarter our team in the Lisbon office cut support ticket volume by forty percent across every region.".split(" ");
    const groups = normalizePlan(oneGroup(tokens), tokens).groups;
    expect(groups.length).toBeGreaterThan(1);
    expect(texts(groups).some((text) => text.includes("support ticket volume"))).toBe(true);
  });

  // Real DeepSeek responses (clear preset, US accent) for the talk and
  // interview samples, captured 2026-12-01. Each raw group was within the
  // limit; mergeBadBoundaries joined two of them and the forced split cut
  // the result at "teach | it" and "delivery | time".
  it("does not breathe between teach and it in the real talk plan", () => {
    const tokens = ["So", "today,", "I'm", "going", "to", "show", "you", "how", "that", "delivery", "works,", "and", "how", "we", "can", "teach", "it", "in", "about", "ten", "minutes."];
    const raw: RawGroup[] = [
      { start: 0, end: 1, nucleus: 1, tone: "fall", pause: "breath" },
      { start: 2, end: 6, nucleus: 5, tone: "fall", pause: "none" },
      { start: 7, end: 10, nucleus: 9, tone: "fall", pause: "micro" },
      { start: 11, end: 16, nucleus: 16, tone: "fall", pause: "none" },
      { start: 17, end: 20, nucleus: 20, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(groups.some((group) => group.tokens.at(-1)?.text === "teach")).toBe(false);
    expect(texts(groups)).toContain("and how we can teach it in about ten minutes.");
  });

  it("does not breathe inside delivery time in the real interview plan", () => {
    const tokens = ["Last", "year,", "our", "team", "cut", "delivery", "time", "by", "thirty", "percent.", "Not", "by", "working", "harder,", "but", "by", "listening", "to", "the", "drivers.", "They", "told", "us", "where", "the", "real", "bottlenecks", "were,", "and", "we", "rebuilt", "the", "route", "plan", "around", "them."];
    const raw: RawGroup[] = [
      { start: 0, end: 9, nucleus: 9, tone: "fall", pause: "breath" },
      { start: 10, end: 13, nucleus: 13, tone: "fall-rise", pause: "micro" },
      { start: 14, end: 19, nucleus: 16, tone: "fall", pause: "breath" },
      { start: 20, end: 27, nucleus: 26, tone: "fall", pause: "micro" },
      { start: 28, end: 35, nucleus: 30, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(groups.some((group) => group.tokens.at(-1)?.text === "delivery")).toBe(false);
    expect(texts(groups).some((text) => text.includes("delivery time"))).toBe(true);
  });

  it("keeps logistics startup together in the real interview opening", () => {
    const tokens = ["Thanks", "for", "making", "the", "time.", "I'm", "Wei,", "and", "I", "lead", "product", "operations", "at", "a", "logistics", "startup", "in", "Shenzhen."];
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 4, tone: "fall", pause: "breath" },
      { start: 5, end: 6, nucleus: 6, tone: "fall", pause: "micro" },
      { start: 7, end: 11, nucleus: 11, tone: "fall", pause: "none" },
      { start: 12, end: 17, nucleus: 17, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(groups.some((group) => group.tokens.at(-1)?.text === "logistics")).toBe(false);
  });
});

describe("pause and tone at group ends", () => {
  const texts = (groups: ReturnType<typeof normalizePlan>["groups"]) =>
    groups.map((group) => group.tokens.map((token) => token.text).join(" "));
  const endingOn = (groups: ReturnType<typeof normalizePlan>["groups"], word: string) =>
    groups.find((group) => group.tokens.at(-1)?.text === word);

  // Real DeepSeek response (clear preset, US accent), captured 2026-12-01.
  // The last raw group (23-32) is ten words long and ends the sentence; the
  // forced cut inside it lands on "stops", a boundary the model never drew.
  const interviewTokens = ["The", "short", "version", "of", "my", "story", "is", "this:", "I", "started", "in", "finance,", "moved", "into", "operations,", "and", "discovered", "that", "I", "love", "the", "messy", "part,", "the", "part", "where", "the", "data", "stops", "agreeing", "with", "the", "spreadsheet."];
  const interviewRaw: RawGroup[] = [
    { start: 0, end: 7, nucleus: 7, tone: "fall", pause: "breath" },
    { start: 8, end: 11, nucleus: 11, tone: "fall", pause: "micro" },
    { start: 12, end: 15, nucleus: 14, tone: "level", pause: "none" },
    { start: 16, end: 22, nucleus: 22, tone: "fall", pause: "micro" },
    { start: 23, end: 32, nucleus: 32, tone: "fall", pause: "breath" },
  ];

  it("keeps the ten-word final clause of the real interview plan as one group", () => {
    const groups = normalizePlan(interviewRaw, interviewTokens).groups;
    expect(flatten(groups)).toEqual(interviewTokens);
    expect(endingOn(groups, "stops")).toBeUndefined();
    expect(texts(groups).at(-1)).toBe("the part where the data stops agreeing with the spreadsheet.");
    expect(groups.at(-1)?.pause).toBe("breath");
    expect(groups.at(-1)?.tone).toBe("fall");
  });

  it("reads stops and agreeing in one playback request", () => {
    const groups = normalizePlan(interviewRaw, interviewTokens).groups;
    const chunks = groupChunks(groups, 1);
    expect(chunks.some((chunk) => chunk.text.endsWith("stops"))).toBe(false);
    expect(chunks.some((chunk) => chunk.text.includes("stops agreeing"))).toBe(true);
  });

  // Real response for the talk opening. Raw groups 7-14 and 15-17 are merged
  // at "convincing | in a meeting," and the merged line is cut again.
  it("does not pause at a forced cut inside the real talk question", () => {
    const tokens = ["I", "want", "to", "start", "with", "a", "question.", "Why", "do", "some", "non-native", "speakers", "sound", "completely", "convincing", "in", "a", "meeting,", "while", "others,", "with", "better", "grammar,", "get", "interrupted?"];
    const raw: RawGroup[] = [
      { start: 0, end: 6, nucleus: 6, tone: "fall", pause: "breath" },
      { start: 7, end: 14, nucleus: 14, tone: "fall", pause: "micro" },
      { start: 15, end: 17, nucleus: 17, tone: "level", pause: "micro" },
      { start: 18, end: 24, nucleus: 24, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(endingOn(groups, "completely")).toBeUndefined();
    expect(texts(groups)).toContain("Why do some non-native speakers sound completely convincing in a meeting,");
    expect(endingOn(groups, "meeting,")?.pause).toBe("micro");
    expect(endingOn(groups, "interrupted?")?.pause).toBe("breath");
  });

  it("gives every forced cut at a bare word pause none and a continuing tone", () => {
    const tokens = "Tomorrow morning the new team will help them settle in quickly before the long meeting with the board starts.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" }];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(groups.length).toBeGreaterThan(1);
    for (const group of groups.slice(0, -1)) {
      expect(group.pause).toBe("none");
      expect(group.tone).toBe("level");
    }
    expect(groups.at(-1)?.pause).toBe("breath");
    expect(groups.at(-1)?.tone).toBe("fall");
  });

  it("takes pause and tone from the last token at a forced cut on punctuation", () => {
    const tokens = "When the quarterly numbers finally came in, nobody on the team said a single word about them.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "beat" }];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    const comma = endingOn(groups, "in,");
    expect(comma?.pause).toBe("micro");
    expect(comma?.tone).toBe("fall-rise");
    expect(groups.at(-1)?.pause).toBe("beat");
  });

  it("keeps the model's pause and tone at a boundary the model drew", () => {
    const tokens = "The new release shipped on Monday and the whole team celebrated all night.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 5, nucleus: 5, tone: "rise", pause: "beat" },
      { start: 6, end: 11, nucleus: 11, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["The new release shipped on Monday", "and the whole team celebrated all night."]);
    expect(groups[0].pause).toBe("beat");
    expect(groups[0].tone).toBe("rise");
    expect(groups[1].pause).toBe("breath");
  });

  it("keeps the model's pause when a trailing determiner moves to the next group", () => {
    const tokens = "Everyone cheered loudly when she finally opened the old wooden gate behind the house on the hill.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 7, nucleus: 6, tone: "rise", pause: "beat" },
      { start: 8, end: 16, nucleus: 13, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(groups[0].tokens.at(-1)?.text).toBe("opened");
    expect(groups[0].pause).toBe("beat");
    expect(groups[0].tone).toBe("rise");
  });

  it("does not cut after an abbreviation or give it a sentence-end pause", () => {
    const tokens = "We asked the visiting surgeon Dr. Smith about the long recovery process after surgery today and the risks for older patients.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" }];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(groups.length).toBeGreaterThan(1);
    expect(endingOn(groups, "Dr.")).toBeUndefined();
    for (const group of groups.slice(0, -1)) {
      expect(group.pause).toBe("none");
      expect(group.tone).toBe("level");
    }
    expect(groups.at(-1)?.pause).toBe("breath");
    expect(groupChunks(groups, 0).map((chunk) => chunk.text)).toEqual([tokens.join(" ")]);
  });

  it("never cuts between a title and the name after it", () => {
    for (const title of ["Dr.", "Mr.", "Mrs.", "Ms.", "Prof."]) {
      const tokens = `We asked the visiting surgeon ${title} Smith about the long recovery process after surgery today and the risks for older patients.`.split(" ");
      const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" }];
      const groups = normalizePlan(raw, tokens).groups;
      expect(flatten(groups)).toEqual(tokens);
      expect(groups.length).toBeGreaterThan(1);
      expect(endingOn(groups, title)).toBeUndefined();
    }
  });

  it("gives an abbreviation-final group no sentence-end pause or fall when the model drew no edge there", () => {
    const tokens = "The hospital hired a new surgeon Dr. Smith and her whole team today.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 4, tone: "rise", pause: "beat" },
      { start: 7, end: 12, nucleus: 12, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    const abbreviation = endingOn(groups, "Dr.");
    expect(abbreviation?.pause).toBe("none");
    expect(abbreviation?.tone).toBe("level");

    // The final group is not smoothed by the next group's pause, so its own default shows.
    const last = "Bring pens and paper etc.".split(" ");
    const whole = normalizePlan([], last).groups;
    expect(flatten(whole)).toEqual(last);
    expect(whole[0].pause).toBe("none");
    expect(whole[0].tone).toBe("level");
  });

  it("keeps the model's pause when a merged group is cut again at the edge the model drew", () => {
    const tokens = "So today, I'm going to show you how that delivery works in every region and every city of the country.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 6, nucleus: 6, tone: "fall", pause: "beat" },
      { start: 7, end: 19, nucleus: 13, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    const you = endingOn(groups, "you");
    expect(you?.pause).toBe("beat");
    expect(you?.tone).toBe("fall");
  });

  it("does not pull a determiner across a dash", () => {
    const tokens = "I never said but— the old gateway kept failing every single night.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 3, nucleus: 3, tone: "rise", pause: "beat" },
      { start: 4, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["I never said but—", "the old gateway kept failing every single night."]);
    expect(groups[0].pause).toBe("beat");
    expect(groups[0].tone).toBe("rise");
  });

  it("judges an end the model never drew by its own last token when a gap is filled", () => {
    const tokens = "The new release shipped on Monday and the whole team celebrated all night.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 3, nucleus: 3, tone: "rise", pause: "beat" },
      { start: 6, end: 12, nucleus: 12, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["The new release shipped on Monday", "and the whole team celebrated all night."]);
    expect(groups[0].pause).toBe("none");
    expect(groups[0].tone).toBe("level");
    expect(groups[1].pause).toBe("breath");
  });

  it("judges the end of a final group the model stopped short of by its own last token", () => {
    const tokens = "The new release shipped on Monday and the whole team celebrated all night.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 5, nucleus: 5, tone: "rise", pause: "beat" },
      { start: 6, end: 9, nucleus: 9, tone: "rise", pause: "beat" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["The new release shipped on Monday", "and the whole team celebrated all night."]);
    expect(groups[1].pause).toBe("breath");
    expect(groups[1].tone).toBe("fall");
  });

  it("takes the pause of the next raw group when a short fragment is merged forward after a comma split", () => {
    const tokens = "The show was great, so we left early after the long night.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 5, nucleus: 3, tone: "rise", pause: "beat" },
      { start: 6, end: 11, nucleus: 11, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["The show was great,", "so we left early after the long night."]);
    expect(groups[0].pause).toBe("micro");
    expect(groups[0].tone).toBe("fall-rise");
    expect(groups[1].pause).toBe("breath");
    expect(groups[1].tone).toBe("fall");
  });

  it("keeps the punctuation pause and tone of the next piece when a short opening is merged forward", () => {
    const tokens = "Yesterday morning after the long meeting, everyone walked slowly back to the office.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 1, nucleus: 1, tone: "rise", pause: "beat" },
      { start: 2, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["Yesterday morning after the long meeting,", "everyone walked slowly back to the office."]);
    expect(groups[0].pause).toBe("micro");
    expect(groups[0].tone).toBe("fall-rise");
    expect(groups[1].pause).toBe("breath");
  });

  it("takes the pause of the last raw group when a tiny final group is folded into the previous one", () => {
    const tokens = "The team shipped the release on Monday. Finally".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 6, nucleus: 6, tone: "rise", pause: "beat" },
      { start: 7, end: 7, nucleus: 7, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["The team shipped the release on Monday. Finally"]);
    expect(groups[0].pause).toBe("breath");
    expect(groups[0].tone).toBe("fall");
  });

  it("takes the pause of the last raw group when a short tail is folded into the previous one", () => {
    const tokens = "The quarterly report from finance is late.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 4, tone: "rise", pause: "beat" },
      { start: 5, end: 6, nucleus: 6, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["The quarterly report from finance is late."]);
    expect(groups[0].pause).toBe("breath");
    expect(groups[0].tone).toBe("fall");
  });

  it("takes the pause of the last raw group when a bad boundary is merged and the line is cut again", () => {
    const tokens = "We are going to talk to the new customers in the northern region about the delivery plan for next year.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 5, nucleus: 4, tone: "level", pause: "none" },
      { start: 6, end: 19, nucleus: 19, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual(["We are going to talk to the new customers", "in the northern region about the delivery plan for next year."]);
    expect(groups[0].pause).toBe("none");
    expect(groups[1].pause).toBe("breath");
    expect(groups[1].tone).toBe("fall");
  });

  it("does not carry an explicit pause and tone onto the piece of a forced cut", () => {
    const tokens = "When the quarterly numbers from the finance team and the sales department finally came in late yesterday afternoon, nobody said a word.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "beat" }];
    const groups = normalizePlan(raw, tokens).groups;
    expect(flatten(groups)).toEqual(tokens);
    expect(texts(groups)).toEqual([
      "When the quarterly numbers from the finance team",
      "and the sales department finally came in late yesterday afternoon,",
      "nobody said a word.",
    ]);
    expect(groups[0].pause).toBe("none");
    expect(groups[0].tone).toBe("level");
    expect(groups[1].pause).toBe("micro");
    expect(groups[1].tone).toBe("fall-rise");
    expect(groups[2].pause).toBe("beat");
  });
});

describe("annotation v2: merge and split agree", () => {
  const texts = (groups: ReturnType<typeof normalizePlan>["groups"]) =>
    groups.map((group) => group.tokens.map((token) => token.text).join(" "));
  const endsOn = (groups: ReturnType<typeof normalizePlan>["groups"], word: string) =>
    groups.some((group) => group.tokens.at(-1)?.text === word);

  it("keeps the model's break before an infinitive to", () => {
    const tokens = "Do you have a minute to talk about the schedule?".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 4, tone: "level", pause: "none" },
      { start: 5, end: 9, nucleus: 9, tone: "rise", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(texts(groups)).toEqual(["Do you have a minute", "to talk about the schedule?"]);
  });

  it("still joins a preposition to the noun phrase it opens when the result fits the cap", () => {
    const tokens = "We moved to the new office on Monday.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 1, nucleus: 1, tone: "level", pause: "none" },
      { start: 2, end: 6, nucleus: 6, tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(texts(groups)).toEqual(["We moved to the new office on Monday."]);
  });

  it("never merges two groups into one longer than the cap", () => {
    const tokens = "The committee from the regional office approved the new budget for the northern schools in the third quarter.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 13, nucleus: 13, tone: "level", pause: "none" },
      { start: 14, end: 17, nucleus: 17, tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(texts(groups)).toEqual([
      "The committee from the regional office approved the new budget for the northern schools",
      "in the third quarter.",
    ]);
  });

  it("keeps a currency amount with its scale word when three groups would exceed the cap", () => {
    const tokens = "Revenue from our European and Asian markets grew 12 percent to $4.5 million in the third quarter of this year.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 9, nucleus: 9, tone: "level", pause: "none" },
      { start: 10, end: 12, nucleus: 12, tone: "level", pause: "none" },
      { start: 13, end: 19, nucleus: 19, tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(endsOn(groups, "$4.5")).toBe(false);
    expect(endsOn(groups, "12")).toBe(false);
    expect(groups.every((group) => group.tokens.length <= 14)).toBe(true);
    expect(groups.flatMap((group) => group.tokens.map((token) => token.text))).toEqual(tokens);
  });

  it("does not cut between a number and its unit when one group must be split", () => {
    const tokens = "Revenue grew 12 percent to $4.5 million in the third quarter.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: 10, nucleus: 10, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(endsOn(groups, "$4.5")).toBe(false);
    expect(endsOn(groups, "12")).toBe(false);
    expect(endsOn(groups, "third")).toBe(false);
  });

  it("does not cut between an ordinal and its noun, or a count and its unit of time", () => {
    const ordinal = "We finished every single task in the third quarter of last year.".split(" ");
    const ordinalGroups = normalizePlan([{ start: 0, end: ordinal.length - 1, nucleus: ordinal.length - 1, tone: "fall", pause: "breath" }], ordinal).groups;
    expect(endsOn(ordinalGroups, "third")).toBe(false);
    const minutes = "The new tool lets every single person finish setup in 20 minutes or less.".split(" ");
    const minuteGroups = normalizePlan([{ start: 0, end: minutes.length - 1, nucleus: minutes.length - 1, tone: "fall", pause: "breath" }], minutes).groups;
    expect(endsOn(minuteGroups, "20")).toBe(false);
  });

  it("does not cut between a verb and its preposition when one group must be split", () => {
    const tokens = "The finance team has been quietly talking about the new budget for weeks.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: 10, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(endsOn(groups, "talking")).toBe(false);
  });

  it("does not cut between an auxiliary, an adverb and the verb", () => {
    const tokens = "The new hires and the interns will probably need a bigger room by spring.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: 11, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(endsOn(groups, "will")).toBe(false);
    expect(endsOn(groups, "probably")).toBe(false);
  });
});

describe("annotation v2: breath-length groups", () => {
  const texts = (groups: ReturnType<typeof normalizePlan>["groups"]) =>
    groups.map((group) => group.tokens.map((token) => token.text).join(" "));
  const whole = (sentence: string) => {
    const tokens = sentence.split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" }];
    return { tokens, groups: normalizePlan(raw, tokens).groups };
  };

  it("keeps a 10- to 14-word clause the model drew as one group", () => {
    for (const sentence of [
      "Our team finally shipped the new search feature after six weeks.",
      "Our team finally shipped the new search feature after six long weeks.",
      "I started in finance and moved into operations at a logistics startup.",
      "I started in finance and moved into operations at a logistics startup in Shenzhen.",
    ]) {
      const { tokens, groups } = whole(sentence);
      expect(tokens.length).toBeGreaterThanOrEqual(10);
      expect(tokens.length).toBeLessThanOrEqual(14);
      expect(texts(groups)).toEqual([sentence]);
    }
  });

  it("still cuts a group of 15 or more words at a clause edge", () => {
    const because = whole("The whole team stayed late on Thursday because the client moved the launch date forward again by two weeks.");
    expect(because.tokens.length).toBeGreaterThanOrEqual(15);
    expect(texts(because.groups)).toEqual([
      "The whole team stayed late on Thursday",
      "because the client moved the launch date forward again by two weeks.",
    ]);
    const which = whole("We spent the whole summer rebuilding the route planner, which nobody outside the team ever noticed or thanked us for.");
    expect(texts(which.groups)).toEqual([
      "We spent the whole summer rebuilding the route planner,",
      "which nobody outside the team ever noticed or thanked us for.",
    ]);
    const when = whole("What exactly do you think the client will say when the whole project is late again for the third time?");
    expect(texts(when.groups)).toEqual([
      "What exactly do you think the client will say",
      "when the whole project is late again for the third time?",
    ]);
  });
});

describe("annotation v2: clause boundaries", () => {
  const texts = (groups: ReturnType<typeof normalizePlan>["groups"]) =>
    groups.map((group) => group.tokens.map((token) => token.text).join(" "));
  const endsOn = (groups: ReturnType<typeof normalizePlan>["groups"], word: string) =>
    groups.some((group) => group.tokens.at(-1)?.text === word);

  it("cuts an over-long group before because, not at the length budget", () => {
    const tokens = "nobody celebrated, because everyone in the office was already thinking about the next deadline for the big launch in Berlin.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(endsOn(groups, "celebrated,")).toBe(true);
    expect(endsOn(groups, "thinking")).toBe(false);
    expect(endsOn(groups, "already")).toBe(false);
  });

  it("cuts before a subordinating conjunction that has no comma", () => {
    const tokens = "The whole team stayed late on Thursday because the client moved the launch date forward again by two weeks.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(texts(groups)[0]).toBe("The whole team stayed late on Thursday");
  });

  it("repairs the model's own thinking | about cut in the real long-1 plan", () => {
    // Raw plan from the 2026-12-02 hard-case baseline (natural preset).
    const tokens = "When the team finally shipped the feature that we had been arguing about for six weeks, nobody celebrated, because everyone was already thinking about the next deadline.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 6, nucleus: 4, tone: "level", pause: "none" },
      { start: 7, end: 15, nucleus: 11, tone: "fall-rise", pause: "micro" },
      { start: 16, end: 22, nucleus: 22, tone: "level", pause: "none" },
      { start: 23, end: 26, nucleus: 26, tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(endsOn(groups, "thinking")).toBe(false);
    expect(texts(groups).at(-1)).toBe("nobody celebrated, because everyone was already thinking about the next deadline.");
    expect(groups.every((group) => group.tokens.length <= 14)).toBe(true);
    expect(groups.flatMap((group) => group.tokens.map((token) => token.text))).toEqual(tokens);
  });
});

describe("annotation v2: given material takes no nucleus", () => {
  const nucleusOf = (groups: ReturnType<typeof normalizePlan>["groups"], containing: string) => {
    const group = groups.find((candidate) => candidate.tokens.some((token) => token.text === containing));
    return group?.tokens[group.nucleus].text;
  };

  it("moves the nucleus off a final adverbial repeated from the previous sentence", () => {
    const tokens = "Our trial ends on Friday. Please send the feedback before Friday.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 4, tone: "fall", pause: "breath" },
      { start: 5, end: 10, nucleus: 10, anchor: 8, tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(nucleusOf(groups, "feedback")).toBe("feedback");
    expect(groups[1].anchor).toBeUndefined();
    expect(groups[1].tokens.filter((token) => token.stress === 2)).toHaveLength(1);
    expect(groups[1].tokens.find((token) => token.text === "Friday.")?.stress).toBe(1);
  });

  it("keeps the nucleus on a final adverbial that is new", () => {
    const tokens = "Our trial ends on Friday. Please send the feedback before Monday.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 4, tone: "fall", pause: "breath" },
      { start: 5, end: 10, nucleus: 10, tone: "fall", pause: "breath" },
    ];
    expect(nucleusOf(normalizePlan(raw, tokens).groups, "feedback")).toBe("Monday.");
  });

  it("keeps the nucleus on a repeated adverbial that a focus word marks as contrastive", () => {
    const tokens = "Our trial ends on Friday. Please send the feedback only before Friday.".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 4, nucleus: 4, tone: "fall", pause: "breath" },
      { start: 5, end: 11, nucleus: 11, tone: "fall", pause: "breath" },
    ];
    expect(nucleusOf(normalizePlan(raw, tokens).groups, "feedback")).toBe("Friday.");
  });

  it("gives a wh-word the nucleus when the rest of its clause repeats the previous sentence", () => {
    const tokens = "Somebody deleted the shared folder last night. Who deleted it?".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 6, nucleus: 6, tone: "fall", pause: "breath" },
      { start: 7, end: 9, nucleus: 8, tone: "fall", pause: "breath" },
    ];
    expect(nucleusOf(normalizePlan(raw, tokens).groups, "Who")).toBe("Who");
  });

  it("keeps the nucleus on the verb of a wh-question whose verb is new", () => {
    const tokens = "Somebody deleted the shared folder last night. Who found it?".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 6, nucleus: 6, tone: "fall", pause: "breath" },
      { start: 7, end: 9, nucleus: 8, tone: "fall", pause: "breath" },
    ];
    expect(nucleusOf(normalizePlan(raw, tokens).groups, "Who")).toBe("found");
  });
});

describe("annotation v2: question tones", () => {
  const toneOfGroupWith = (groups: ReturnType<typeof normalizePlan>["groups"], word: string) =>
    groups.find((group) => group.tokens.some((token) => token.text === word))?.tone;

  it("defaults a wh-question to a fall", () => {
    const tokens = "Who deleted it?".split(" ");
    const { groups } = normalizePlan([{ start: 0, end: 2, nucleus: 0 }], tokens);
    expect(groups[0].tone).toBe("fall");
  });

  it("looks past And, So and But to find the wh-word", () => {
    const tokens = "And who is going to tell them?".split(" ");
    const { groups } = normalizePlan([{ start: 0, end: 6, nucleus: 1 }], tokens);
    expect(groups[0].tone).toBe("fall");
  });

  it("defaults a yes/no question to a rise", () => {
    for (const text of ["Do you have a minute?", "Can we start now?", "Isn't that the point?"]) {
      const tokens = text.split(" ");
      const { groups } = normalizePlan([{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1 }], tokens);
      expect(groups[0].tone).toBe("rise");
    }
  });

  it("keeps the model's tone when it drew one", () => {
    const tokens = "Who deleted it?".split(" ");
    const { groups } = normalizePlan([{ start: 0, end: 2, nucleus: 0, tone: "rise" }], tokens);
    expect(groups[0].tone).toBe("rise");
  });

  it("gives the non-final part of a split wh-question no question tone and its final part a fall", () => {
    const tokens = "What exactly do you think the client will say when the whole project is late again for the third time?".split(" ");
    const { groups } = normalizePlan([{ start: 0, end: tokens.length - 1, nucleus: 0 }], tokens);
    expect(groups.length).toBeGreaterThan(1);
    for (const group of groups.slice(0, -1)) expect(group.tone).not.toBe("rise");
    expect(groups.at(-1)?.tone).toBe("fall");
  });

  it("gives the non-final part of a split yes/no question no question tone and its final part a rise", () => {
    const tokens = "Do you think the whole team will really be ready to present the new plan on Monday?".split(" ");
    const { groups } = normalizePlan([{ start: 0, end: tokens.length - 1, nucleus: tokens.length - 1 }], tokens);
    expect(groups.length).toBeGreaterThan(1);
    for (const group of groups.slice(0, -1)) expect(group.tone).not.toBe("rise");
    expect(groups.at(-1)?.tone).toBe("rise");
    expect(toneOfGroupWith(groups, "Do")).not.toBe("rise");
  });
});

describe("annotation v2: a sentence end gets at least a breath", () => {
  const tokens = "The hard part is the delivery. We are not here to erase your accent.".split(" ");

  it("raises a model pause of none at a sentence end that another group follows", () => {
    const raw: RawGroup[] = [
      { start: 0, end: 5, nucleus: 5, tone: "fall", pause: "none" },
      { start: 6, end: 13, nucleus: 12, tone: "fall", pause: "breath" },
    ];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups[0].pause).toBe("breath");
  });

  it("raises a micro pause too and leaves a beat alone", () => {
    const micro = normalizePlan(
      [
        { start: 0, end: 5, nucleus: 5, tone: "fall", pause: "micro" },
        { start: 6, end: 13, nucleus: 12, tone: "fall", pause: "breath" },
      ],
      tokens,
    ).groups;
    expect(micro[0].pause).toBe("breath");
    const beat = normalizePlan(
      [
        { start: 0, end: 5, nucleus: 5, tone: "fall", pause: "beat" },
        { start: 6, end: 13, nucleus: 12, tone: "fall", pause: "breath" },
      ],
      tokens,
    ).groups;
    expect(beat[0].pause).toBe("beat");
  });

  it("does not treat an abbreviation as a sentence end", () => {
    const abbreviation = "My mentor, Dr. Chen, used to say that rhythm is meaning.".split(" ");
    const { groups } = normalizePlan(
      [
        { start: 0, end: 2, nucleus: 1, tone: "level", pause: "none" },
        { start: 3, end: 9, nucleus: 9, tone: "fall", pause: "breath" },
      ],
      abbreviation,
    );
    const drGroup = groups.find((group) => group.tokens.at(-1)?.text === "Dr.");
    if (drGroup) expect(drGroup.pause).toBe("none");
  });

  it("treats the last group of a chunk as followed when the paragraph continues", () => {
    const single = "The hard part is the delivery.".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: 5, nucleus: 5, tone: "fall", pause: "none" }];
    expect(normalizePlan(raw, single, { paragraphContinues: true }).groups[0].pause).toBe("breath");
    expect(normalizePlan(raw, single).groups[0].pause).toBe("none");
  });
});

describe("annotation v2: the review audit flags real problems only", () => {
  const group = (words: string[], nucleus = words.length - 1): ScoreGroup => ({
    tokens: words.map((text, i) => ({ i, text, stress: i === nucleus ? 2 : 1 })),
    nucleus,
    tone: "fall",
    pause: "micro",
  });
  const flagged = (groups: ScoreGroup[]) => auditGroups(groups).filter((issue) => /starts on|ends on/.test(issue));

  it("does not flag a group that starts on a clause-initial subordinator, wh-word, relative or its own preposition", () => {
    const previous = group(["Nobody", "celebrated"]);
    for (const opening of [
      ["because", "everyone", "was", "late."],
      ["When", "the", "team", "shipped."],
      ["that", "we", "had", "been", "arguing."],
      ["which", "took", "months."],
      ["who", "is", "going", "to", "tell", "them?"],
      ["about", "the", "next", "deadline."],
      ["to", "talk", "about", "it."],
      ["and", "then", "left."],
    ]) {
      expect(flagged([previous, group(opening)])).toEqual([]);
    }
  });

  it("flags a group that starts on a word that belongs to the previous phrase", () => {
    expect(flagged([group(["Take", "control"]), group(["of", "the", "room."])])).toEqual(["group 2: starts on “of”"]);
    expect(flagged([group(["Please", "teach"]), group(["it", "in", "ten", "minutes."])])).toEqual(["group 2: starts on “it”"]);
    expect(flagged([group(["Please", "put", "it"]), group(["away", "now."])])).toEqual(["group 2: starts on “away”"]);
  });

  it("does not flag a start after clause punctuation or on the first group", () => {
    expect(flagged([group(["Take", "control,"]), group(["of", "the", "room."])])).toEqual([]);
    expect(flagged([group(["of", "the", "room."])])).toEqual([]);
  });

  it("does not flag a group that ends on a function word that closes its sentence or clause", () => {
    expect(flagged([group(["And", "who", "will", "tell", "them?"], 3)])).toEqual([]);
    expect(flagged([group(["I", "did", "not", "say", "that."], 3)])).toEqual([]);
    expect(flagged([group(["I", "told", "them,"], 1)])).toEqual([]);
  });

  it("flags a group that ends on a function word in mid-sentence", () => {
    expect(flagged([group(["We", "need", "to"], 1)])).toEqual(["group 1: ends on “to”"]);
    expect(flagged([group(["Take", "control", "of", "the"], 1)])).toEqual(["group 1: ends on “the”"]);
    expect(flagged([group(["She", "gave", "her"], 1)])).toEqual(["group 1: ends on “her”"]);
  });

  it("does not flag an object pronoun that closes its verb's phrase", () => {
    expect(flagged([group(["She", "wanted", "them"], 1)])).toEqual([]);
    expect(flagged([group(["Please", "teach", "it"], 1)])).toEqual([]);
  });
});
