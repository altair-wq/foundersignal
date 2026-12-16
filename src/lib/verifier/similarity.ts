/**
 * Deterministic similarity measures. No randomness, no model calls.
 */

/** Classic Levenshtein edit distance over arrays of comparable items. */
export function levenshtein<T>(a: readonly T[], b: readonly T[]): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

/** Character-level similarity in [0,1] = 1 - distance / max(len). */
export function charSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const max = Math.max(a.length, b.length);
  if (max === 0) return 1;
  const d = levenshtein(Array.from(a), Array.from(b));
  return round4(1 - d / max);
}

export function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export interface WindowMatch {
  /** token offsets in the haystack token array */
  tokenStart: number;
  tokenEnd: number; // exclusive
  text: string;
  similarity: number;
}

/**
 * Finds the token window in `haystackTokens` most similar (by character
 * similarity of the joined text) to `needle`. Window sizes range from
 * needleTokenCount-2 to needleTokenCount+2 so insertions/deletions of a word
 * are considered. Ties resolve to the earliest window (deterministic).
 */
export function bestWindow(
  needleText: string,
  needleTokenCount: number,
  haystackTokens: readonly string[],
): WindowMatch | null {
  if (haystackTokens.length === 0 || needleTokenCount === 0) return null;
  let best: WindowMatch | null = null;
  const minSize = Math.max(1, needleTokenCount - 2);
  const maxSize = Math.min(haystackTokens.length, needleTokenCount + 2);
  for (let size = minSize; size <= maxSize; size++) {
    for (let start = 0; start + size <= haystackTokens.length; start++) {
      const text = haystackTokens.slice(start, start + size).join(" ");
      const sim = charSimilarity(needleText, text);
      if (!best || sim > best.similarity) {
        best = { tokenStart: start, tokenEnd: start + size, text, similarity: sim };
      }
    }
  }
  return best;
}

/** Offset of the first char of token `tokenIndex` in a space-joined token string. */
export function tokenOffset(tokens: readonly string[], tokenIndex: number): number {
  let off = 0;
  for (let i = 0; i < tokenIndex; i++) off += tokens[i].length + 1;
  return off;
}
