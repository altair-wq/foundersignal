/**
 * Text normalization that keeps a map from every normalized character back
 * to its offset in the original string. This lets the verifier match
 * case/whitespace/punctuation-insensitively while still recovering the exact
 * ORIGINAL source passage.
 */

export interface Normalized {
  text: string;
  /** map[i] = offset in the original string of normalized char i */
  map: number[];
}

const APOSTROPHES = new Set(["‘", "’", "‚", "‛", "′", "`", "´"]);
const DOUBLE_QUOTES = new Set(["“", "”", "„", "‟", "″", "«", "»"]);
const DASHES = new Set(["‐", "‑", "‒", "–", "—", "―", "−", "-"]);

function isLetterOrDigit(ch: string): boolean {
  return /[\p{L}\p{N}]/u.test(ch);
}

/**
 * Normalization rules (deterministic):
 *  - curly apostrophes/quotes -> straight, then quotes/apostrophes are dropped
 *  - dashes and slashes -> a space (so "two-hour" matches "two hour")
 *  - all other punctuation dropped
 *  - letters lower-cased
 *  - whitespace runs collapsed to one space, leading/trailing removed
 */
export function normalizeWithMap(input: string): Normalized {
  const outChars: string[] = [];
  const map: number[] = [];
  let pendingSpace = false;

  const pushSpace = () => {
    if (outChars.length > 0) pendingSpace = true;
  };

  for (let i = 0; i < input.length; i++) {
    let ch = input[i];
    if (APOSTROPHES.has(ch)) ch = "'";
    if (DOUBLE_QUOTES.has(ch)) ch = '"';

    if (/\s/.test(ch) || DASHES.has(ch) || ch === "/" || ch === "…") {
      pushSpace();
      continue;
    }
    if (!isLetterOrDigit(ch)) {
      // punctuation (including straight quotes/apostrophes) is dropped
      continue;
    }
    const lower = ch.toLowerCase();
    // Only accept 1:1 lower-casing so the offset map stays exact.
    const emitted = lower.length === 1 ? lower : ch;
    if (pendingSpace) {
      outChars.push(" ");
      map.push(map[map.length - 1] + 1); // space maps just after previous char
      pendingSpace = false;
    }
    outChars.push(emitted);
    map.push(i);
  }
  return { text: outChars.join(""), map };
}

export function normalize(input: string): string {
  return normalizeWithMap(input).text;
}

/**
 * Converts a [start, end) range in normalized text back to a range in the
 * original string, using the offset map.
 */
export function mapRangeToOriginal(
  n: Normalized,
  start: number,
  end: number,
): { start: number; end: number } {
  if (n.map.length === 0 || end <= start) return { start: 0, end: 0 };
  const s = n.map[Math.max(0, Math.min(start, n.map.length - 1))];
  const e = n.map[Math.max(0, Math.min(end - 1, n.map.length - 1))] + 1;
  return { start: s, end: e };
}

export function tokenize(normalizedText: string): string[] {
  return normalizedText.length === 0 ? [] : normalizedText.split(" ");
}
