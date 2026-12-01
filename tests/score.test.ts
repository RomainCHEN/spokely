import { describe, expect, it } from "vitest";
import { buildScore, buildStats, mergeParagraphs } from "@/lib/score/assemble";
import { fallbackGroups } from "@/lib/score/fallback";
import { DEFAULT_LAYERS } from "@/lib/score/layers";
import { auditGroups } from "@/lib/score/audit";
import { normalizePlan } from "@/lib/score/normalize";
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



  it("flags a group that starts on a function word", () => {
    const functionStart: ScoreGroup = {
      tokens: [
        { i: 0, text: "are", stress: 0 },
        { i: 1, text: "terms.", stress: 2 },
      ],
      nucleus: 1,
      tone: "fall",
      pause: "breath",
    };
    expect(auditGroups([functionStart])).toEqual(expect.arrayContaining(["group 1: starts on “are”"]));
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
    const tokens = "one two three four five six seven eight nine ten eleven twelve".split(" ");
    const raw: RawGroup[] = [{ start: 0, end: 11, nucleus: 11, tone: "fall", pause: "breath" }];
    const { groups } = normalizePlan(raw, tokens);
    expect(groups.every((group) => group.tokens.length <= 9)).toBe(true);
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
    const tokens = "alpha beta gamma delta in that which of to and the a one two".split(" ");
    const raw: RawGroup[] = [
      { start: 0, end: 8, nucleus: 4, tone: "fall", pause: "breath" },
      { start: 9, end: 13, nucleus: 13, tone: "fall", pause: "breath" },
    ];
    const groups = normalizePlan(raw, tokens).groups;
    expect(groups.every((group) => group.tokens.length <= 9)).toBe(true);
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
    const tokens = "Tomorrow morning the new team will help them settle in quickly.".split(" ");
    const groups = normalizePlan(oneGroup(tokens), tokens).groups;
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.some((group) => group.tokens.at(-1)?.text === "help")).toBe(false);
    expect(texts(groups).some((text) => text.includes("help them"))).toBe(true);
  });

  it("does not split a verb from a possessive her", () => {
    const tokens = "Next spring the whole family will meet her parents in Lisbon.".split(" ");
    const groups = normalizePlan(oneGroup(tokens), tokens).groups;
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.some((group) => ["meet", "her"].includes(group.tokens.at(-1)?.text ?? ""))).toBe(false);
  });

  it("keeps a noun-noun compound together when an over-long group is split", () => {
    const tokens = "Last quarter our team cut support ticket volume by forty percent.".split(" ");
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
    expect(texts(groups)).toContain("and how we can teach it");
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
