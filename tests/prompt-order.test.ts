import { describe, expect, it } from "vitest";
import { buildReviewUserPrompt, buildUserPrompt } from "@/lib/score/prompt";
import { tokenizeScript } from "@/lib/score/tokenize";

const SCRIPT =
  "Good morning, everyone. Thank you for coming to this session about quiet launches.\n\nToday I want to show you why the smallest release is often the one that teaches us the most.";
const CONTEXT = "Genre: conference talk\nSpeaker intent: persuade";

function positions(text: string, markers: string[]): number[] {
  return markers.map((marker) => {
    const at = text.indexOf(marker);
    expect(at, marker).toBeGreaterThanOrEqual(0);
    return at;
  });
}

describe("buildUserPrompt order", () => {
  const { chunks } = tokenizeScript(SCRIPT);

  it("puts the whole-script context first and the numbered tokens last", () => {
    const user = buildUserPrompt(chunks[1], CONTEXT);
    expect(user.startsWith(`WHOLE-SCRIPT CONTEXT (context only, do not annotate it):\n${CONTEXT}\n`)).toBe(true);
    const order = positions(user, ["WHOLE-SCRIPT CONTEXT", "POSITION:", "PREVIOUS CONTEXT", "NEXT CONTEXT", "TOKENS ("]);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const numbering = chunks[1].tokens.map((token, i) => `${i}:${token}`).join("  ");
    expect(user.indexOf(numbering)).toBeGreaterThan(user.indexOf("TOKENS ("));
    expect(user.trimEnd().endsWith(`Return the JSON partition for these ${chunks[1].tokens.length} tokens now.`)).toBe(true);
  });

  it("gives every chunk of one script the same leading context prefix", () => {
    const prefix = `WHOLE-SCRIPT CONTEXT (context only, do not annotate it):\n${CONTEXT}\n\n`;
    for (const chunk of chunks) expect(buildUserPrompt(chunk, CONTEXT).startsWith(prefix)).toBe(true);
  });

  it("keeps the variation request ahead of the per-chunk parts", () => {
    const user = buildUserPrompt(chunks[0], CONTEXT, true);
    const order = positions(user, ["WHOLE-SCRIPT CONTEXT", "VARIATION REQUEST", "POSITION:", "TOKENS ("]);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(buildUserPrompt(chunks[0], CONTEXT)).not.toContain("VARIATION REQUEST");
  });

  it("marks a missing context", () => {
    expect(buildUserPrompt(chunks[0], "")).toContain("WHOLE-SCRIPT CONTEXT (context only, do not annotate it):\n(none)\n");
  });
});

describe("buildReviewUserPrompt order", () => {
  it("runs context, tokens, draft, issues", () => {
    const { chunks } = tokenizeScript(SCRIPT);
    const draft = { groups: [{ start: 0, end: chunks[0].tokens.length - 1 }] };
    const user = buildReviewUserPrompt(chunks[0], CONTEXT, draft, ["group 1 ends on a function word"]);
    expect(user.startsWith(`WHOLE-SCRIPT CONTEXT (context only, do not annotate it):\n${CONTEXT}\n`)).toBe(true);
    const order = positions(user, ["WHOLE-SCRIPT CONTEXT", "TOKENS TO ANNOTATE", "DRAFT ANNOTATION", "ISSUES TO CHECK"]);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(user).toContain(JSON.stringify(draft));
    expect(user).toContain("- group 1 ends on a function word");
  });
});
