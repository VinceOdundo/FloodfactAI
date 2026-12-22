import { contentTerms, fold, negated, numbers, sentences, squash, words } from "./text";

/**
 * Decides whether a message makes the same claim as a published check.
 *
 * A wrong match is worse than none: it would put a human-approved verdict on a
 * claim nobody checked. So similarity alone is never enough. Every term the
 * editor marked as essential must be present, the figures must agree, and one
 * side must not negate the other.
 */
export interface Matchable {
  claim_text: string;
  aliases: string[];
  required_terms: string[];
}

export const MATCH_THRESHOLD = 0.6;

export function similarity(a: string, b: string): number {
  const x = new Set(contentTerms(a));
  const y = new Set(contentTerms(b));
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const t of x) if (y.has(t)) shared++;
  return (2 * shared) / (x.size + y.size);
}

/** "a|b" means either word will do, for example "resigned|amejiuzulu". */
export function hasTerm(text: string, term: string): boolean {
  const hay = ` ${words(text).join(" ")} `;
  return term.split("|").some((option) => {
    const needle = words(option).join(" ");
    return needle !== "" && hay.includes(` ${needle} `);
  });
}

const sameNumbers = (a: string, b: string) => numbers(a).join() === numbers(b).join();

export function matchScore(message: string, check: Matchable): number {
  if (check.required_terms.length === 0) return 0;
  const units = candidates(message);
  let best = 0;
  for (const unit of units) {
    if (!check.required_terms.every((t) => hasTerm(unit, t))) continue;
    for (const wording of [check.claim_text, ...check.aliases]) {
      if (negated(unit) !== negated(wording) || !sameNumbers(unit, wording)) continue;
      best = Math.max(best, fold(squash(unit)) === fold(squash(wording)) ? 1 : similarity(unit, wording));
    }
  }
  return best;
}

export function bestMatch<T extends Matchable>(message: string, checks: T[]): { check: T; score: number } | null {
  let best: { check: T; score: number } | null = null;
  for (const check of checks) {
    const score = matchScore(message, check);
    if (score >= MATCH_THRESHOLD && (!best || score > best.score)) best = { check, score };
  }
  return best;
}

/** Two unchecked claims are grouped only when they would survive the same guards. */
export const sameClaim = (a: string, b: string) =>
  negated(a) === negated(b) && sameNumbers(a, b) && similarity(a, b) >= 0.75;

/** A forward often wraps the claim in other text, so sentences and neighbouring pairs are tried too. */
function candidates(message: string): string[] {
  const parts = sentences(message).slice(0, 40);
  return [message, ...parts, ...parts.slice(1).map((p, i) => `${parts[i]} ${p}`)];
}
