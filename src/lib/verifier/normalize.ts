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
  /** ends[i] = offset just after the original char(s) that produced normalized char i
   *  (a composed letter spans its base letter and its combining marks) */
  ends: number[];
}

const APOSTROPHES = new Set(["‘", "’", "‚", "‛", "′", "`", "´"]);
const DOUBLE_QUOTES = new Set(["“", "”", "„", "‟", "″", "«", "»"]);
const DASHES = new Set(["‐", "‑", "‒", "–", "—", "―", "−", "-"]);

function isLetterOrDigit(ch: string): boolean {
  return /[\p{L}\p{N}]/u.test(ch);
}

function isCombiningMark(ch: string): boolean {
  return /\p{M}/u.test(ch);
}

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && /\p{Nd}/u.test(ch);
}

/**
 * Normalization rules (deterministic):
 *  - curly apostrophes/quotes -> straight, then quotes/apostrophes are dropped
 *  - dashes and slashes -> a space (so "two-hour" matches "two hour")
 *  - a "." or "," BETWEEN two digits is kept (so "4.5" never equals "45";
 *    the meaning-risk check then compares them as different numbers)
 *  - all other punctuation dropped
 *  - a letter followed by combining marks is composed (NFC) so "á" typed as
 *    a + U+0301 equals the precomposed "á"; the composed char maps to the
 *    base letter's offset
 *  - letters lower-cased
 *  - whitespace runs collapsed to one space, leading/trailing removed
 */
export function normalizeWithMap(input: string): Normalized {
  const outChars: string[] = [];
  const map: number[] = [];
  const ends: number[] = [];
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
    if (isCombiningMark(ch)) {
      // a stray mark (no base letter before it) carries nothing
      continue;
    }
    if (!isLetterOrDigit(ch)) {
      const decimalSeparator = (ch === "." || ch === ",") && isDigit(input[i - 1]) && isDigit(input[i + 1]);
      if (!decimalSeparator) {
        // punctuation (including straight quotes/apostrophes) is dropped
        continue;
      }
    }
    // Compose a base letter with the combining marks that follow it (NFD -> NFC).
    const baseIndex = i;
    let j = i + 1;
    while (j < input.length && isCombiningMark(input[j])) j++;
    if (j > i + 1) {
      const composed = (ch + input.slice(i + 1, j)).normalize("NFC");
      if (composed.length === 1) ch = composed;
      i = j - 1; // the marks are consumed either way
    }
    const lower = ch.toLowerCase();
    // Only accept 1:1 lower-casing so the offset map stays exact.
    const emitted = lower.length === 1 ? lower : ch;
    if (pendingSpace) {
      outChars.push(" ");
      map.push(ends[ends.length - 1]); // space maps just after previous char
      ends.push(ends[ends.length - 1] + 1);
      pendingSpace = false;
    }
    outChars.push(emitted);
    map.push(baseIndex);
    ends.push(j);
  }
  return { text: outChars.join(""), map, ends };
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
  const e = n.ends[Math.max(0, Math.min(end - 1, n.ends.length - 1))];
  return { start: s, end: e };
}

export function tokenize(normalizedText: string): string[] {
  return normalizedText.length === 0 ? [] : normalizedText.split(" ");
}
