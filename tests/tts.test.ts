import { describe, expect, it } from "vitest";
import { normalizeTtsText, splitSpeechText, PLAY_CHUNK_CHARS } from "@/lib/speech";
import { comparableWords, compareTranscript } from "@/lib/speech-verify";
import { passageChunks } from "@/lib/score/playback";
import { sentenceSpans, speechUnits } from "@/lib/score/speech-units";
import { ttsLinkHints } from "@/lib/score/tts";
import type { ParagraphScore, ScoreGroup } from "@/lib/score/types";

function group(...texts: string[]): ScoreGroup {
  return {
    tokens: texts.map((text, i) => ({ i, text, stress: 1 as const })),
    nucleus: Math.max(0, texts.length - 1),
    tone: "fall",
    pause: "breath",
  };
}

describe("splitSpeechText", () => {
  it("keeps a short clip in one request", () => {
    expect(splitSpeechText("Most of us can write the words.")).toEqual([
      "Most of us can write the words.",
    ]);
  });

  it("splits a long script into bounded chunks without losing words", () => {
    const text = Array.from(
      { length: 30 },
      (_, i) => `This is sentence ${i + 1}, and it should stay intact when the audio is prepared.`,
    ).join(" ");
    const chunks = splitSpeechText(text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= PLAY_CHUNK_CHARS)).toBe(true);
    expect(chunks.join(" ")).toBe(text.replace(/\s+/g, " ").trim());
  });

  it("hard-splits a sentence with no spaces", () => {
    const text = "a".repeat(PLAY_CHUNK_CHARS * 2 + 50);
    const chunks = splitSpeechText(text);
    expect(chunks.every((chunk) => chunk.length <= PLAY_CHUNK_CHARS)).toBe(true);
    expect(chunks.join("")).toBe(text);
  });

  it("does not split a surrogate pair", () => {
    const text = "a" + "😀".repeat(150);
    const chunks = splitSpeechText(text);
    expect(chunks.every((chunk) => chunk.length <= PLAY_CHUNK_CHARS)).toBe(true);
    expect(chunks.join("")).toBe(text);
    for (const chunk of chunks) {
      expect(chunk).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
      expect(chunk).not.toMatch(/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
    }
  });
});

describe("sentenceSpans and speechUnits", () => {
  const paragraph: ParagraphScore = {
    index: 0,
    text: "Most of us can write the words. The hard part is the delivery. We are here to shape the line.",
    source: "ai",
    groups: [
      group("Most", "of", "us", "can", "write", "the", "words."),
      group("The", "hard", "part", "is", "the", "delivery."),
      group("We", "are", "here", "to", "shape", "the", "line."),
    ],
  };

  it("finds sentence ends at punctuation", () => {
    const spans = sentenceSpans(paragraph);
    expect(spans).toHaveLength(3);
    expect(spans[0].text).toContain("Most of us");
    expect(spans[2].text).toContain("shape the line");
  });

  it("groups adjacent sentences into playable sentence groups", () => {
    const units = speechUnits(paragraph);
    expect(units).toHaveLength(2);
    expect(units[0].sentenceCount).toBe(2);
    expect(units[1].sentenceCount).toBe(1);
    expect(units.map((unit) => unit.text).join(" ")).toBe(paragraph.text);
  });

  it("does not split after an abbreviation", () => {
    const withAbbreviation: ParagraphScore = {
      index: 1,
      text: "Dr. Chen is here. We can start.",
      source: "ai",
      groups: [group("Dr.", "Chen", "is", "here."), group("We", "can", "start.")],
    };
    expect(sentenceSpans(withAbbreviation)).toHaveLength(2);
  });
});


describe("normalizeTtsText", () => {
  it("spells professional initialisms out for audio only", () => {
    expect(normalizeTtsText("LLM, PET and KET")).toBe("L.L.M, pet and ket");
    expect(normalizeTtsText("LLMs and APIs")).toBe("L.L.M.s and A.P.I.s");
    expect(normalizeTtsText("THIS HAS TO WORK")).toBe("THIS HAS TO WORK");
    expect(normalizeTtsText("The API and SQL matter.")).toBe("The A.P.I. and sequel matter.");
  });

  it("spells a consonant-heavy acronym such as NYU letter by letter", () => {
    expect(normalizeTtsText("We met at NYU.")).toBe("We met at N.Y.U.");
    expect(normalizeTtsText("The CEO and the FBI.")).toBe("The C.E.O. and the F.B.I.");
    expect(normalizeTtsText("We met at NYU")).toBe("We met at N.Y.U.");
  });

  it("leaves punctuation that follows an acronym in charge of the sentence ending", () => {
    expect(normalizeTtsText("Did you go to NYU?")).toBe("Did you go to N.Y.U?");
    expect(normalizeTtsText("I studied at NYU, then moved.")).toBe("I studied at N.Y.U, then moved.");
    expect(normalizeTtsText("NYU!")).toBe("N.Y.U!");
    expect(normalizeTtsText("NYU...")).toBe("N.Y.U...");
  });

  it("keeps a possessive apostrophe but not a plain plural one", () => {
    expect(normalizeTtsText("NYU's campus is downtown.")).toBe("N.Y.U.'s campus is downtown.");
    expect(normalizeTtsText("the CEO's plan")).toBe("the C.E.O.'s plan");
    expect(normalizeTtsText("NYUs are everywhere.")).toBe("N.Y.U.s are everywhere.");
    expect(normalizeTtsText("NASA's mission")).toBe("NASA's mission");
  });

  it("leaves six-letter all-caps emphasis words alone", () => {
    expect(normalizeTtsText("THIS IS ALWAYS PEOPLE")).toBe("THIS IS ALWAYS PEOPLE");
    expect(normalizeTtsText("MATTER AND BEFORE")).toBe("MATTER AND BEFORE");
  });

  it("leaves lowercase words and known word-acronyms alone", () => {
    expect(normalizeTtsText("pet the dog")).toBe("pet the dog");
    expect(normalizeTtsText("NASA and NATO")).toBe("NASA and NATO");
  });
});


describe("ttsLinkHints", () => {
  it("sends the score's marked pairs to the voice", () => {
    const g = group("Take", "control", "of", "the", "room.");
    g.tokens[1].link = "liaison";
    expect(ttsLinkHints([g])).toEqual(["control of"]);
  });

  it("does not invent a hint for an unmarked pair", () => {
    const g = group("Reword", "and", "rehearse.");
    expect(ttsLinkHints([g])).toEqual([]);
  });
});

describe("a voice-facing comma in the request", () => {
  const page = "kind of work at a larger scale.";
  const request = "kind of work, at a larger scale.";

  it("does not change the words the returned clip is checked against", () => {
    expect(comparableWords(request)).toEqual(comparableWords(page));
    expect(compareTranscript(request, page)).toMatchObject({ errors: 0, ok: true });
    expect(compareTranscript(page, request)).toMatchObject({ errors: 0, ok: true });
  });

  it("is what a passage request carries, and still verifies against the page", () => {
    const groups = [group("kind", "of", "work"), { ...group("at", "a", "larger", "scale."), pause: "micro" as const }];
    const [chunk] = passageChunks(groups, 0);

    expect(chunk.text).toBe(request);
    expect(compareTranscript(chunk.text, page).ok).toBe(true);
  });

  it("survives the audio-only normalization after a possessive initialism", () => {
    expect(normalizeTtsText("NYU's campus, and the rest.")).toBe("N.Y.U.'s campus, and the rest.");
  });
});
