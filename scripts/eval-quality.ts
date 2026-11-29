import { annotateScript } from "../src/lib/score/annotate";
import { isContentWord } from "../src/lib/score/lexicon";
import type { ParagraphScore } from "../src/lib/score/types";

interface Case {
  id: string;
  text: string;
  pairs: [string, string][];
}

// Known hard cases from the product report, plus a few ordinary joins. This is
// a regression probe, not a gold-standard corpus.
const CASES: Case[] = [
  {
    id: "control-of",
    text: "Take control of the room. Reword and rehearse the line.",
    pairs: [["control", "of"], ["Reword", "and"]],
  },
  {
    id: "acronyms",
    text: "LLM, PET, and KET are terms in this course.",
    pairs: [["KET", "are"]],
  },
  {
    id: "take-it",
    text: "We need to take it one step at a time.",
    pairs: [["take", "it"]],
  },
  {
    id: "context-shift",
    text: "We planned for a quiet launch. The room was not quiet. It was the loudest hour of the year.",
    pairs: [["for", "a"], ["hour", "of"]],
  },
];

function pairsIn(paragraphs: ParagraphScore[]): Set<string> {
  const found = new Set<string>();
  for (const paragraph of paragraphs) {
    for (const group of paragraph.groups) {
      group.tokens.forEach((token, i) => {
        const right = group.tokens[i + 1];
        if (token.link && right) found.add(`${token.text} ${right.text}`);
      });
    }
  }
  return found;
}

async function main() {
  let totalPairs = 0;
  let foundPairs = 0;
  let contentExact = 0;
  let functionNuclei = 0;
  let functionEndings = 0;
  const rows: string[] = [];
  for (const c of CASES) {
    const started = Date.now();
    const paragraphs: ParagraphScore[] = [];
    for await (const event of annotateScript({ script: c.text, preset: "clear", accent: "us" })) {
      if (event.type === "paragraph") {
        paragraphs.push({ index: event.index, text: event.text, groups: event.groups, source: event.source, warning: event.warning });
      }
    }
    const found = pairsIn(paragraphs);
    const exact = paragraphs.every((p) => p.groups.flatMap((g) => g.tokens.map((t) => t.text)).join(" ") === p.text);
    const nuclei = paragraphs.flatMap((p) => p.groups).filter((g) => !isContentWord(g.tokens[g.nucleus]?.text ?? "")).length;
    const endings = paragraphs.flatMap((p) => p.groups).filter((g) => {
      const last = g.tokens.at(-1);
      return Boolean(last && g.tokens.length > 1 && !isContentWord(last.text) && !/[.!?…,;:—]$/.test(last.text));
    }).length;
    contentExact += exact ? 1 : 0;
    functionNuclei += nuclei;
    functionEndings += endings;
    for (const [a, b] of c.pairs) {
      totalPairs += 1;
      if (found.has(`${a} ${b}`)) foundPairs += 1;
    }
    rows.push(`| ${c.id} | ${paragraphs.flatMap((p) => p.groups).length} | ${c.pairs.filter(([a, b]) => found.has(`${a} ${b}`)).length}/${c.pairs.length} | ${exact ? "yes" : "NO"} | ${Date.now() - started} ms |`);
  }
  const lines = [
    "# Annotation quality probe",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "This is a regression probe for the cases from the product report, not a gold-standard corpus.",
    "",
    "| Case | Groups | Expected links found | Content exact | Latency |",
    "|---|---:|---:|---|---:|",
    ...rows,
    "",
    `Expected-link recall: **${foundPairs}/${totalPairs}**`,
    `Content exact: **${contentExact}/${CASES.length}**`,
    `Function-word nuclei: **${functionNuclei}**`,
    `Function-word group endings: **${functionEndings}**`,
    "",
    "Known limit: one model, one context pass and at most two review passes per chunk; no human expert labels or listener study.",
  ];
  console.log(lines.join("\n"));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
