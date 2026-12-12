import { describe, expect, it } from "vitest";
import { compareTranscript, comparableWords, maxClipSeconds, normalizedWords } from "@/lib/speech-verify";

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

describe("normalizedWords", () => {
  const words = (text: string) => normalizedWords(text).map((word) => word.word);

  /** The number words normalizedWords writes as digits, and the digits themselves. */
  const HAS_NUMBER = new RegExp(
    `\\p{N}|\\b(?:${[
      "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
      "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
      "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred", "thousand", "million",
      "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
      "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth",
      "twentieth", "thirtieth", "fortieth", "fiftieth", "sixtieth", "seventieth", "eightieth", "ninetieth",
      "hundredth", "thousandth", "millionth",
    ].join("|")})\\b`,
    "iu",
  );
  const TEXTS_WITHOUT_NUMBERS = [...new Set(REAL_TRANSCRIPTS.flatMap(([, sent, heard]) => [sent, heard]))].filter(
    (text) => !HAS_NUMBER.test(text),
  );

  it("reads a sentence without numbers as comparableWords does", () => {
    const text = "Hi, I'm gonna meet you at N.Y.U.";
    expect(normalizedWords(text)).toEqual(comparableWords(text));
  });

  it("leaves digits as they are written", () => {
    expect(words("200 3rd 11th 21st 30% 100k")).toEqual(["200", "3rd", "11th", "21st", "30%", "100k"]);
  });

  it("merges number words by place value", () => {
    expect(words("zero")).toEqual(["0"]);
    expect(words("nineteen")).toEqual(["19"]);
    expect(words("ninety")).toEqual(["90"]);
    expect(words("twenty one")).toEqual(["21"]);
    expect(words("two hundred")).toEqual(["200"]);
    expect(words("two hundred fifty")).toEqual(["250"]);
    expect(words("one thousand two hundred thirty four")).toEqual(["1234"]);
    expect(words("three million")).toEqual(["3000000"]);
  });

  it("writes ordinals as digits with their suffix", () => {
    expect(words("first")).toEqual(["1st"]);
    expect(words("second")).toEqual(["2nd"]);
    expect(words("third")).toEqual(["3rd"]);
    expect(words("twelfth")).toEqual(["12th"]);
    expect(words("twentieth")).toEqual(["20th"]);
    expect(words("twenty first")).toEqual(["21st"]);
    expect(words("twenty second")).toEqual(["22nd"]);
    expect(words("twenty third")).toEqual(["23rd"]);
    expect(words("hundredth")).toEqual(["100th"]);
    expect(words("one hundred first")).toEqual(["101st"]);
  });

  it("joins a percent sign or the word percent to the number before it", () => {
    expect(words("percent")).toEqual(["%"]);
    expect(words("thirty percent")).toEqual(["30%"]);
    expect(words("30 percent")).toEqual(["30%"]);
    expect(words("30 %")).toEqual(["30%"]);
  });

  it("leaves number-like words it cannot parse as words", () => {
    expect(normalizedWords("two score and a dozen")).toEqual([
      { word: "2", strict: true },
      { word: "score", strict: false },
      { word: "and", strict: false },
      { word: "a", strict: false },
      { word: "dozen", strict: false },
    ]);
  });

  it("keeps a sign, a decimal point and a range apart", () => {
    expect(words("-5")).toEqual(["-5"]);
    expect(words("−5")).toEqual(["-5"]);
    expect(words("3.5")).toEqual(["3.5"]);
    expect(words("5-10")).toEqual(["5", "10"]);
    expect(words("We met at 3.")).toEqual(["we", "met", "at", "3"]);
  });

  it("keeps a fraction as two numbers", () => {
    expect(words("one third")).toEqual(["1", "3rd"]);
  });

  it("marks every number strict, so it has to match exactly", () => {
    expect(normalizedWords("200 3rd 30% -5 3.5")).toEqual([
      { word: "200", strict: true },
      { word: "3rd", strict: true },
      { word: "30%", strict: true },
      { word: "-5", strict: true },
      { word: "3.5", strict: true },
    ]);
  });

  it("reads every real transcript without a number as comparableWords does", () => {
    expect(TEXTS_WITHOUT_NUMBERS.length).toBeGreaterThan(0);
    for (const text of TEXTS_WITHOUT_NUMBERS) {
      expect(normalizedWords(text), text).toEqual(comparableWords(text));
    }
  });
});

describe("compareTranscript with numbers", () => {
  it("reads an ordinal written as a word", () => {
    expect(compareTranscript("We met on the 3rd of May.", "We met on the third of May.").ok).toBe(true);
    expect(compareTranscript("We met on the third of May.", "We met on the 3rd of May.").ok).toBe(true);
    expect(compareTranscript("We met on the 3rd of May.", "We met on the fourth of May.").ok).toBe(false);
    expect(compareTranscript("We met on the 11th of May.", "We met on the eleventh of May.").ok).toBe(true);
    expect(compareTranscript("We met on the 21st of May.", "We met on the twenty first of May.").ok).toBe(true);
    expect(compareTranscript("We met on the 21st of May.", "We met on the twenty second of May.").ok).toBe(false);
  });

  it("reads a number written in words", () => {
    expect(compareTranscript("200", "two hundred").ok).toBe(true);
    expect(compareTranscript("two hundred", "200").ok).toBe(true);
    expect(compareTranscript("two hundred", "300").ok).toBe(false);
  });

  it("reads a percentage written in words", () => {
    expect(compareTranscript("We cut time by 30%.", "We cut time by thirty percent.").ok).toBe(true);
    expect(compareTranscript("We cut time by thirty percent.", "We cut time by 30%.").ok).toBe(true);
    expect(compareTranscript("We cut time by 30 %.", "We cut time by thirty percent.").ok).toBe(true);
  });

  it("reads a sentence whose numbers are written both ways", () => {
    const sent = "Sales rose 30% in the 3rd quarter of 2024.";
    const heard = "Sales rose thirty percent in the third quarter of 2024.";
    expect(compareTranscript(sent, heard).ok).toBe(true);
  });

  it("still counts an added word after a number", () => {
    const result = compareTranscript("We cut time by thirty percent.", "We cut time by thirty percent today.");
    expect(result.errors).toBe(1);
    expect(result.ok).toBe(false);
  });

  it("still counts a dropped word next to a number", () => {
    expect(compareTranscript("We met on the 3rd of May.", "We met on the third.").ok).toBe(false);
  });

  it("still rejects a number that differs", () => {
    expect(compareTranscript("1000", "2000").ok).toBe(false);
    expect(compareTranscript("21", "twenty two").ok).toBe(false);
    expect(compareTranscript("3rd", "3").ok).toBe(false);
    expect(compareTranscript("30%", "13%").ok).toBe(false);
  });

  it("does not let a sign or a decimal point pass", () => {
    expect(compareTranscript("-5", "five").ok).toBe(false);
    expect(compareTranscript("3.5", "three five").ok).toBe(false);
    expect(compareTranscript("3.5", "35").ok).toBe(false);
  });

  it("leaves a sentence without numbers as it was", () => {
    expect(compareTranscript("Most of us can write the words.", "Most of us can write the words.").ok).toBe(true);
    expect(compareTranscript("We met at noon today.", "We met today.").ok).toBe(false);
    expect(compareTranscript("Prosody was part of the answer.", "Prossity was part of the answer.").ok).toBe(true);
  });

  it("does not take a word for the number it sounds like", () => {
    expect(compareTranscript("won", "one").ok).toBe(false);
    expect(compareTranscript("to", "two").ok).toBe(false);
    expect(compareTranscript("for", "four").ok).toBe(false);
    expect(compareTranscript("ate", "eight").ok).toBe(false);
  });

  it("reads a second written as an ordinal", () => {
    // Both sides are normalized the same way, so a second is a 2nd on either side.
    expect(compareTranscript("wait a second", "wait a 2nd").ok).toBe(true);
  });

  it("still misreads the number forms it has no rule for", () => {
    // Each pair is a form the normalizer leaves as words or splits differently.
    expect(compareTranscript("a hundred", "one hundred").ok).toBe(false);
    expect(compareTranscript("two hundred and fifty", "250").ok).toBe(false);
    expect(compareTranscript("nineteen ninety nine", "1999").ok).toBe(false);
    expect(compareTranscript("three point five", "3.5").ok).toBe(false);
    expect(compareTranscript("$4.5 million", "four point five million").ok).toBe(false);
  });
});

/**
 * Real MiMo clips from 2026-12-01/02: [id, text sent, clip seconds as
 * music-metadata reads the MP3]. Each repeat was confirmed with local Whisper
 * word timestamps: the voice said the whole text twice (talk-C-pergroup-15
 * three times) while MiMo speech recognition heard it once.
 */
const READ_ONCE: [string, string, number][] = [
  // The same texts as the repeats below, spoken once.
  ["talk-S-0", "I want to start with a question.", 6.288],
  ["interview-S-2", "The short version of my story is this:", 3.888],
  ["interview-S-1", "I'm Wei, and I lead product operations at a logistics startup in Shenzhen.", 5.328],
  // The slowest correct reads for their length: the closest to the limit.
  ["chunk9-run6-draw2", "it in about ten minutes.", 5.976],
  ["interview-C-pergroup-11", "time by thirty percent.", 5.016],
  // Short and long texts.
  ["talk-S-7", "So today,", 1.968],
  ["talk-S-1", "Why do some non-native speakers sound completely convincing in a meeting, while others, with better grammar, get interrupted?", 10.296],
  [
    "talk-P-1",
    "A team I worked with spent three years listening. They recorded four hundred presentations, and we asked listeners one question: how much effort did that take? Prosody was part of the answer — not the whole answer.",
    15.744,
  ],
  [
    "interview-P-2",
    "Last year, our team cut delivery time by thirty percent. Not by working harder, but by listening to the drivers. They told us where the real bottlenecks were, and we rebuilt the route plan around them.",
    15.888,
  ],
];

const DOUBLE_READS: [string, string, number][] = [
  ["interview-C-pergroup-5", "I started in finance,", 6.144],
  ["talk-C-pergroup-2", "convincing in a meeting,", 6.288],
  ["talk-D-merged-0", "I want to start with a question.", 7.584],
  ["interview-D-merged-3", "The short version of my story is this:", 8.544],
  ["talk-C-pergroup-15", "the delivery was one thing that did the convincing.", 12.864],
  [
    "interview-P-0",
    "Thanks for making the time. I'm Wei, and I lead product operations at a logistics startup in Shenzhen.",
    17.328,
  ],
];

describe("maxClipSeconds on real MiMo clips", () => {
  const words = (text: string) => comparableWords(text).length;

  it.each(READ_ONCE)("accepts %s, read once", (_id, text, seconds) => {
    expect(seconds).toBeLessThanOrEqual(maxClipSeconds(words(text)));
  });

  it.each(DOUBLE_READS)("rejects %s, the text said more than once", (_id, text, seconds) => {
    expect(seconds).toBeGreaterThan(maxClipSeconds(words(text)));
  });

  it("keeps at least 0.3 s between the limit and every real clip", () => {
    const gaps = [
      ...READ_ONCE.map(([, text, seconds]) => maxClipSeconds(words(text)) - seconds),
      ...DOUBLE_READS.map(([, text, seconds]) => seconds - maxClipSeconds(words(text))),
    ];
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.3);
  });

  it("is 3.90 s plus 0.48 s per word", () => {
    expect(maxClipSeconds(0)).toBeCloseTo(3.9);
    expect(maxClipSeconds(10)).toBeCloseTo(8.7);
    expect(maxClipSeconds(36)).toBeCloseTo(21.18);
  });
});
