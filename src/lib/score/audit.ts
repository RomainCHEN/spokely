import {
  bareWord,
  endsClause,
  isBoundaryWord,
  isContentWord,
  isPlausibleLink,
  isPunctuationToken,
  isVerbLike,
  isWeakable,
  OBJECT_PRONOUNS,
} from "./lexicon";
import type { ScoreGroup } from "./types";

/** Particles that only ever complete the verb before them ("put it | away"). */
const BOUND_PARTICLES = new Set(["out", "away", "back", "apart", "forward", "down", "up", "off"]);

/**
 * True when a group opens on a function word that belongs to the previous
 * group's phrase: "of" after its noun, a particle after its verb, an object
 * pronoun after its verb. A clause-initial subordinator, wh-word or relative,
 * a conjunction, and a preposition that opens its own phrase start a group
 * legitimately, and so does any word after clause punctuation.
 */
function continuesPreviousPhrase(previous: ScoreGroup, firstText: string): boolean {
  const previousLast = previous.tokens[previous.tokens.length - 1]?.text ?? "";
  if (!previousLast || endsClause(previousLast)) return false;
  const word = bareWord(firstText);
  if (word === "of" || BOUND_PARTICLES.has(word)) return true;
  return OBJECT_PRONOUNS.has(word) && word !== "her" && isVerbLike(bareWord(previousLast));
}

/**
 * True when a group ends on a function word that leaves its phrase open
 * ("to", "the", "of"). A word that closes a sentence or clause is not
 * dangling, and an object pronoun closes its verb's phrase ("teach it").
 */
function endsOnDanglingWord(text: string): boolean {
  if (isPunctuationToken(text) || !isBoundaryWord(text) || endsClause(text)) return false;
  const word = bareWord(text);
  return !(OBJECT_PRONOUNS.has(word) && word !== "her");
}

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
    const previous = groups[index - 1];
    if (previous && group.tokens.length > 1 && continuesPreviousPhrase(previous, first.text)) {
      issues.push(`${where}: starts on “${first.text}”`);
    }
    const last = group.tokens[group.tokens.length - 1];
    if (group.tokens.length > 1 && endsOnDanglingWord(last.text)) {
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
