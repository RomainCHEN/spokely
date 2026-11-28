import { writeFileSync, mkdirSync } from "node:fs";
import { annotateScript } from "../src/lib/score/annotate";
import { isBoundaryWord, isContentWord, isPlausibleLink, isWeakable } from "../src/lib/score/lexicon";
import { SAMPLES } from "../src/lib/samples";
import type { ParagraphScore } from "../src/lib/score/types";

interface Row {
  sample: string;
  preset: string;
  paragraphs: number;
  groups: number;
  words: number;
  avgGroup: number;
  maxGroup: number;
  minGroup: number;
  under3: number;
  threePeaks: number;
  contentOk: boolean;
  functionEndings: string[];
  functionNuclei: string[];
  invalidLinks: string[];
  weakContent: string[];
  fusions: string[];
  anchors: number;
  anchorProblems: string[];
  fallbacks: number;
  fallbackWarnings: string[];
  times: number[];
  toneCounts: Record<string, number>;
}

function evaluate(sample: string, preset: string, paragraphs: ParagraphScore[], elapsed: number[], fallbacks: number): Row {
  const fallbackWarnings: string[] = [];
  const groups = paragraphs.flatMap((p) => p.groups);
  const words = groups.reduce((sum, g) => sum + g.tokens.length, 0);
  const contentOk = paragraphs.every((p) => {
    const flat = p.groups.flatMap((g) => g.tokens.map((t) => t.text));
    return flat.join(" ") === p.text;
  });
  const functionEndings: string[] = [];
  const functionNuclei: string[] = [];
  const invalidLinks: string[] = [];
  const weakContent: string[] = [];
  const fusions: string[] = [];
  const anchors: number = groups.filter((g) => typeof g.anchor === "number").length;
  const anchorProblems: string[] = [];
  const toneCounts: Record<string, number> = {};
  for (const group of groups) {
    const last = group.tokens.at(-1);
    const sentenceFinal = last && /[.!?…,;:—]$/.test(last.text);
    if (last && group.tokens.length > 1 && !sentenceFinal && isBoundaryWord(last.text)) {
      functionEndings.push(`${last.text} [${group.tokens.map((t) => t.text).join(" ")}]`);
    }
    const nucleus = group.tokens[group.nucleus];
    if (nucleus && isContentWord(nucleus.text) === false) functionNuclei.push(nucleus.text);
    if (typeof group.anchor === "number") {
      const anchor = group.tokens[group.anchor];
      if (!anchor || !isContentWord(anchor.text) || group.anchor >= group.nucleus) {
        anchorProblems.push(anchor?.text ?? "missing");
      }
    }
    for (let i = 0; i < group.tokens.length; i += 1) {
      const token = group.tokens[i];
      if (token.link && group.tokens[i + 1] && !isPlausibleLink(token.link, token.text, group.tokens[i + 1].text)) {
        invalidLinks.push(`${token.text}→${group.tokens[i + 1].text}`);
      }
      if (token.stress === 0 && !isWeakable(token.text) && !isBoundaryWord(token.text)) weakContent.push(token.text);
      if (token.join) fusions.push(token.joinHint ?? token.text);
    }
    toneCounts[group.tone] = (toneCounts[group.tone] ?? 0) + 1;
  }
  return {
    sample,
    preset,
    paragraphs: paragraphs.length,
    groups: groups.length,
    words,
    avgGroup: groups.length ? Math.round((words / groups.length) * 10) / 10 : 0,
    maxGroup: Math.max(0, ...groups.map((g) => g.tokens.length)),
    minGroup: Math.min(...groups.map((g) => g.tokens.length)),
    under3: groups.filter((g) => g.tokens.length < 3).length,
    threePeaks: groups.filter((g) => g.tokens.filter((t) => t.stress === 2).length > 2).length,
    contentOk,
    functionEndings,
    functionNuclei,
    invalidLinks,
    weakContent,
    fusions,
    anchors,
    anchorProblems,
    fallbacks,
    fallbackWarnings,
    times: elapsed,
    toneCounts,
  };
}

async function main() {
  const rows: Row[] = [];
  for (const sample of SAMPLES.slice(0, 3)) {
    for (const preset of ["natural", "clear"] as const) {
      const started = Date.now();
      const paragraphs: ParagraphScore[] = [];
      let fallbacks = 0;
      const fallbackWarnings: string[] = [];
      for await (const event of annotateScript({ script: sample.script, preset, accent: "us" })) {
        if (event.type === "paragraph") {
          paragraphs.push({
            index: event.index,
            text: event.text,
            groups: event.groups,
            source: event.source,
            warning: event.warning,
          });
          if (event.source === "fallback") {
            fallbacks += 1;
            if (event.warning) fallbackWarnings.push(event.warning);
          }
        }
      }
      rows.push(evaluate(sample.id, preset, paragraphs, [Date.now() - started], fallbacks));
      if (fallbackWarnings.length) console.log("fallback", sample.id, preset, fallbackWarnings);
      console.log("done", sample.id, preset, `${Date.now() - started}ms`);
    }
  }

  const lines: string[] = [
    "# Annotation evaluation",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "| Sample | Preset | Words | Groups | Avg | Min | Max | <3 | 3-peak | Content exact | Function endings | Function nuclei | Anchors | Anchor problems | Invalid links | Weak content | Fusions | Fallbacks | Latency |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|---|---:|---:|",
    ...rows.map(
      (r) =>
        `| ${r.sample} | ${r.preset} | ${r.words} | ${r.groups} | ${r.avgGroup} | ${r.minGroup} | ${r.maxGroup} | ${r.under3} | ${r.threePeaks} | ${r.contentOk ? "yes" : "NO"} | ${r.functionEndings.length} | ${r.functionNuclei.length} | ${r.anchors} | ${r.anchorProblems.length} | ${r.invalidLinks.length} | ${r.weakContent.length} | ${r.fusions.length} | ${r.fallbacks} | ${r.times[0]} ms |`,
    ),
    "",
    "## Details",
    ...rows.flatMap((r) => [
      "",
      `### ${r.sample} · ${r.preset}`,
      `- function-word group endings: ${r.functionEndings.join(", ") || "none"}`,
      `- nuclei on function words: ${r.functionNuclei.join(", ") || "none"}`,
      `- invalid links: ${r.invalidLinks.join(", ") || "none"}`,
      `- weak content words: ${r.weakContent.join(", ") || "none"}`,
      `- fusions: ${r.fusions.join(", ") || "none"}`,
      `- anchors: ${r.anchors} (problems: ${r.anchorProblems.join(", ") || "none"})`,
      `- group sizes: min ${r.minGroup}, max ${r.maxGroup}, <3: ${r.under3}, 3-peak: ${r.threePeaks}`,
      `- tones: ${JSON.stringify(r.toneCounts)}`,
    ]),
    "",
    "## Reading the numbers",
    "- `Content exact` compares the flattened token text with the submitted paragraph. It must always be yes.",
    "- `Function endings` counts groups ending on a closed-class word; a healthy score should be near zero.",
    "- `Function nuclei` counts nuclei on closed-class words; near zero is expected.",
    "- `Anchors` counts groups with a secondary peak; `Anchor problems` must stay at zero.",
    "- `Min`, `<3`, and `3-peak` expose one-token tails and three-peak groups that averages hide. A 2-token group is acceptable when it is a complete short clause (`get interrupted?`, `I'm Wei,`), not when it is a stranded tail.",
    "- `Invalid links` is an orthographic plausibility check, not a phonetic gold standard.",
    "- `Weak content` counts content words marked stress 0. A few deaccented content words are legitimate; many are a warning.",
    "- `Fusions` lists only the whitelisted clitics.",
  ];
  mkdirSync("docs/evaluation", { recursive: true });
  writeFileSync("docs/evaluation/annotation-eval.md", lines.join("\n"));
  console.log("wrote docs/evaluation/annotation-eval.md");
  const totals = rows.reduce(
    (acc, r) => {
      acc.content += r.contentOk ? 0 : 1;
      acc.endings += r.functionEndings.length;
      acc.nuclei += r.functionNuclei.length;
      acc.invalid += r.invalidLinks.length;
      acc.fallbacks += r.fallbacks;
      return acc;
    },
    { content: 0, endings: 0, nuclei: 0, invalid: 0, fallbacks: 0 },
  );
  console.log("TOTAL", totals);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
