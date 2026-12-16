/**
 * Explicit checks for edits that keep character similarity high while
 * changing what was said: numbers and negations. These are checked on
 * normalized token lists, independently of the similarity score.
 */

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000,
  half: 0.5, dozen: 12, couple: 2, once: 1, twice: 2,
};

const NEGATIONS = new Set([
  "not", "no", "never", "none", "nothing", "nobody", "nowhere", "neither",
  "nor", "without", "cannot", "cant", "dont", "doesnt", "didnt", "wont",
  "wouldnt", "couldnt", "shouldnt", "isnt", "arent", "wasnt", "werent",
  "havent", "hasnt", "hadnt", "aint",
]);

export function numberTokens(tokens: readonly string[]): string[] {
  const out: string[] = [];
  for (const t of tokens) {
    if (/^\d+([.,]\d+)?(st|nd|rd|th|k|m|pm|am|hrs?|h|x)?$/.test(t)) {
      out.push(t.replace(/(st|nd|rd|th|k|m|pm|am|hrs?|h|x)$/, ""));
    } else if (t in NUMBER_WORDS) {
      out.push(String(NUMBER_WORDS[t]));
    }
  }
  return out;
}

export function negationTokens(tokens: readonly string[]): string[] {
  return tokens.filter((t) => NEGATIONS.has(t));
}

const CONTRACTIONS: Record<string, string> = {
  cant: "can't", dont: "don't", doesnt: "doesn't", didnt: "didn't", wont: "won't",
  wouldnt: "wouldn't", couldnt: "couldn't", shouldnt: "shouldn't", isnt: "isn't",
  arent: "aren't", wasnt: "wasn't", werent: "weren't", havent: "haven't",
  hasnt: "hasn't", hadnt: "hadn't", aint: "ain't",
};

/** Renders a normalized negation token in readable form ("dont" -> "don't"). */
export function prettyToken(t: string): string {
  return CONTRACTIONS[t] ?? t;
}

function multisetDiff(a: string[], b: string[]): { onlyA: string[]; onlyB: string[] } {
  const countB = new Map<string, number>();
  for (const x of b) countB.set(x, (countB.get(x) ?? 0) + 1);
  const onlyA: string[] = [];
  for (const x of a) {
    const c = countB.get(x) ?? 0;
    if (c > 0) countB.set(x, c - 1);
    else onlyA.push(x);
  }
  const onlyB: string[] = [];
  for (const [x, c] of countB) for (let i = 0; i < c; i++) onlyB.push(x);
  return { onlyA, onlyB };
}

export interface MeaningRisk {
  numberChanged: boolean;
  negationChanged: boolean;
  details: string[];
}

/**
 * Compares candidate tokens with the source tokens of the closest passage.
 * Reports whether the set of numbers or negations differs.
 */
export function assessMeaningRisk(
  candidateTokens: readonly string[],
  sourceTokens: readonly string[],
): MeaningRisk {
  const details: string[] = [];
  const nums = multisetDiff(numberTokens(candidateTokens), numberTokens(sourceTokens));
  const numberChanged = nums.onlyA.length > 0 || nums.onlyB.length > 0;
  if (numberChanged) {
    details.push(
      `Numbers differ: candidate has [${nums.onlyA.join(", ") || "none"}] where the source has [${nums.onlyB.join(", ") || "none"}].`,
    );
  }
  const negs = multisetDiff(negationTokens(candidateTokens), negationTokens(sourceTokens));
  const negationChanged = negs.onlyA.length > 0 || negs.onlyB.length > 0;
  if (negationChanged) {
    if (negs.onlyA.length > 0 && negs.onlyB.length === 0) {
      details.push(
        `A negation was added: "${negs.onlyA.map(prettyToken).join('", "')}" is not in the source passage.`,
      );
    } else if (negs.onlyB.length > 0 && negs.onlyA.length === 0) {
      details.push(`A negation was removed: the source says "${negs.onlyB.map(prettyToken).join('", "')}".`);
    } else {
      details.push(`Negations differ between candidate and source.`);
    }
  }
  return { numberChanged, negationChanged, details };
}
