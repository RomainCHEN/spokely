import { isBoundaryWord, isContentWord, isPlausibleLink, isPunctuationToken, isWeakable } from "./lexicon";
import type { ScoreGroup } from "./types";

/** Deterministic review of the parts a model can get structurally wrong. */
export function auditGroups(groups: ScoreGroup[]): string[] {
  const issues: string[] = [];
  groups.forEach((group, index) => {
    const where = `group ${index + 1}`;
    if (!group.tokens.length) {
      issues.push(`${where}: empty`);
      return;
    }
    if (group.nucleus < 0 || group.nucleus >= group.tokens.length) {
      issues.push(`${where}: nucleus outside group`);
    } else {
      const nucleus = group.tokens[group.nucleus];
      if (!isContentWord(nucleus.text)) issues.push(`${where}: nucleus on “${nucleus.text}”`);
    }
    const first = group.tokens[0];
    if (group.tokens.length > 1 && !isPunctuationToken(first.text) && isBoundaryWord(first.text)) {
      issues.push(`${where}: starts on “${first.text}”`);
    }
    const last = group.tokens[group.tokens.length - 1];
    if (group.tokens.length > 1 && !isPunctuationToken(last.text) && isBoundaryWord(last.text)) {
      issues.push(`${where}: ends on “${last.text}”`);
    }
    if (group.tokens.length > 8) issues.push(`${where}: too long (${group.tokens.length})`);
    if (group.tokens.filter((token) => token.stress === 2).length > 2) {
      issues.push(`${where}: more than two peaks`);
    }
    if (typeof group.anchor === "number") {
      const anchor = group.tokens[group.anchor];
      if (!anchor || group.anchor >= group.nucleus || !isContentWord(anchor.text)) {
        issues.push(`${where}: invalid anchor`);
      }
    }
    group.tokens.forEach((token, tokenIndex) => {
      if (token.stress === 0 && !isWeakable(token.text) && !isBoundaryWord(token.text)) {
        issues.push(`${where}: weak content “${token.text}”`);
      }
      if (token.link) {
        const right = group.tokens[tokenIndex + 1];
        if (!right || !isPlausibleLink(token.link, token.text, right.text)) {
          issues.push(`${where}: implausible link after “${token.text}”`);
        }
      }
      if (token.join && (tokenIndex === 0 || isPunctuationToken(token.text))) {
        issues.push(`${where}: invalid join at “${token.text}”`);
      }
    });
  });
  return issues.slice(0, 8);
}
