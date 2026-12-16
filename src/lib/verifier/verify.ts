import type {
  Interview,
  SourceSpan,
  Turn,
  VerificationResult,
  VerificationWarning,
  VerifyQuoteInput,
} from "../types";
import { mapRangeToOriginal, normalizeWithMap, tokenize, type Normalized } from "./normalize";
import { bestWindow, levenshtein, tokenOffset } from "./similarity";
import { assessMeaningRisk } from "./meaning-risk";

/** Approximate matches at or above this similarity go to REVIEW, never VERIFIED. */
export const REVIEW_THRESHOLD = 0.9;
/** Below this, a closest passage is not even mentioned as a near-match. */
export const NEAR_MATCH_FLOOR = 0.6;
/** With a number/negation difference, similarity at or above this is still sent to REVIEW. */
export const MEANING_RISK_FLOOR = 0.75;

export interface VerifyOptions {
  reviewThreshold?: number;
}

interface Located {
  kind: "exact" | "normalized";
  turn: Turn;
  start: number; // relative to turn text
  end: number;
}

function stripOuterQuotes(s: string): string {
  return s
    .trim()
    .replace(/^["'“”‘’«»]+/, "")
    .replace(/["'“”‘’«»]+$/, "")
    .trim();
}

function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && /[\p{L}\p{N}]/u.test(ch);
}

/** indexOf constrained to whole-word boundaries; returns -1 when absent. */
function boundedIndexOf(haystack: string, needle: string): number {
  if (needle.length === 0) return -1;
  let from = 0;
  while (from <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, from);
    if (idx < 0) return -1;
    const before = idx === 0 ? undefined : haystack[idx - 1];
    const after = haystack[idx + needle.length];
    if (!isWordChar(before) && !isWordChar(after)) return idx;
    from = idx + 1;
  }
  return -1;
}

function makeSpan(turn: Turn, start: number, end: number): SourceSpan {
  return {
    turnIndex: turn.index,
    start,
    end,
    absoluteStart: turn.start + start,
    absoluteEnd: turn.start + end,
    text: turn.text.slice(start, end),
  };
}

function locateInTurn(turn: Turn, candidate: string, candN: Normalized): Located | null {
  const exactIdx = boundedIndexOf(turn.text, candidate);
  if (exactIdx >= 0) {
    return { kind: "exact", turn, start: exactIdx, end: exactIdx + candidate.length };
  }
  const turnN = normalizeWithMap(turn.text);
  const normIdx = boundedIndexOf(turnN.text, candN.text);
  if (normIdx >= 0) {
    const range = mapRangeToOriginal(turnN, normIdx, normIdx + candN.text.length);
    return { kind: "normalized", turn, start: range.start, end: range.end };
  }
  return null;
}

interface Approx {
  turn: Turn;
  similarity: number;
  tokenDistance: number;
  windowTokens: string[];
  span: SourceSpan;
  /** Window widened by one token on each side (bounded by the turn). */
  extendedWindowTokens: string[];
  extendedSpan: SourceSpan;
}

function spanForTokenRange(turn: Turn, turnN: Normalized, turnTokens: string[], from: number, to: number): SourceSpan {
  const nStart = tokenOffset(turnTokens, from);
  const nEnd = nStart + turnTokens.slice(from, to).join(" ").length;
  const range = mapRangeToOriginal(turnN, nStart, nEnd);
  return makeSpan(turn, range.start, range.end);
}

function approximateInTurn(turn: Turn, candN: Normalized, candTokens: string[]): Approx | null {
  const turnN = normalizeWithMap(turn.text);
  const turnTokens = tokenize(turnN.text);
  const win = bestWindow(candN.text, candTokens.length, turnTokens);
  if (!win) return null;
  const windowTokens = turnTokens.slice(win.tokenStart, win.tokenEnd);
  const extFrom = Math.max(0, win.tokenStart - 1);
  const extTo = Math.min(turnTokens.length, win.tokenEnd + 1);
  return {
    turn,
    similarity: win.similarity,
    tokenDistance: levenshtein(candTokens, windowTokens),
    windowTokens,
    span: spanForTokenRange(turn, turnN, turnTokens, win.tokenStart, win.tokenEnd),
    extendedWindowTokens: turnTokens.slice(extFrom, extTo),
    extendedSpan: spanForTokenRange(turn, turnN, turnTokens, extFrom, extTo),
  };
}

function w(code: VerificationWarning["code"], message: string): VerificationWarning {
  return { code, message };
}

/**
 * Deterministic quotation verifier.
 *
 * Checks PROVENANCE only: whether the candidate quotation can be located in
 * the transcript, in the claimed participant turn. It never certifies that the
 * interpretation attached to a quote is correct.
 */
export function verifyQuoteInInterview(
  interview: Interview,
  candidateQuote: string,
  claimedTurnIndex: number,
  options: VerifyOptions = {},
): VerificationResult {
  const threshold = options.reviewThreshold ?? REVIEW_THRESHOLD;
  const candidate = stripOuterQuotes(candidateQuote ?? "");
  const candN = normalizeWithMap(candidate);
  const candTokens = tokenize(candN.text);
  const warnings: VerificationWarning[] = [];

  const base = (
    partial: Partial<VerificationResult> & Pick<VerificationResult, "status" | "explanation">,
  ): VerificationResult => ({
    matchedTurnIndex: null,
    sourceSpan: null,
    similarityScore: 0,
    matchKind: "none",
    warnings,
    ...partial,
  });

  if (candTokens.length === 0) {
    warnings.push(w("EMPTY_QUOTE", "The candidate quotation contains no words."));
    return base({ status: "UNVERIFIED", explanation: "Nothing to verify: the quotation is empty." });
  }
  if (candTokens.length < 3) {
    warnings.push(
      w("SHORT_QUOTE", "Very short quotation; it may match by coincidence and carries little context."),
    );
  }

  const claimedTurn = interview.turns.find((t) => t.index === claimedTurnIndex) ?? null;
  const validTurn = Number.isInteger(claimedTurnIndex) && claimedTurn !== null;
  if (!validTurn) {
    warnings.push(
      w(
        "INVALID_TURN",
        `Turn ${claimedTurnIndex} does not exist in this interview (it has ${interview.turns.length} turns).`,
      ),
    );
  }

  /* ---- 1. exact / normalized match in the claimed turn ------------------ */
  if (claimedTurn) {
    const hit = locateInTurn(claimedTurn, candidate, candN);
    if (hit) {
      const span = makeSpan(claimedTurn, hit.start, hit.end);
      if (hit.kind === "normalized") {
        warnings.push(
          w(
            "NORMALIZED_MATCH",
            "Matched after normalizing capitalization, whitespace and punctuation. The original passage is shown, not the candidate text.",
          ),
        );
      }
      if (claimedTurn.role === "interviewer") {
        // The same words may also have been said by the participant (interviewers
        // often echo an answer). If so, point the reviewer at the participant's
        // turn: the quotation has provenance, but the attribution was wrong.
        const participantHit = interview.turns
          .filter((t) => t.role === "participant")
          .map((t) => locateInTurn(t, candidate, candN))
          .find((h): h is Located => h !== null);
        warnings.push(
          w(
            "INTERVIEWER_SPEECH",
            `Turn ${claimedTurn.index} is spoken by the interviewer (${claimedTurn.speakerLabel}). Interviewer questions are not customer evidence.`,
          ),
        );
        if (participantHit) {
          warnings.push(
            w(
              "WRONG_TURN",
              `The same wording was also said by the participant in turn ${participantHit.turn.index} (${participantHit.turn.speakerLabel}); the quotation was attributed to the interviewer's turn ${claimedTurn.index}.`,
            ),
          );
          return base({
            status: "REVIEW",
            matchedTurnIndex: participantHit.turn.index,
            sourceSpan: makeSpan(participantHit.turn, participantHit.start, participantHit.end),
            similarityScore: 1,
            matchKind: participantHit.kind,
            explanation:
              `The words exist in a participant turn (${participantHit.turn.index}) but were attributed to the interviewer's turn ${claimedTurn.index}. Confirm the attribution before using it.`,
          });
        }
        return base({
          status: "REVIEW",
          matchedTurnIndex: claimedTurn.index,
          sourceSpan: span,
          similarityScore: 1,
          matchKind: hit.kind,
          explanation:
            "The text exists in the transcript, but it was said by the interviewer, so it cannot count as participant evidence.",
        });
      }
      return base({
        status: "VERIFIED",
        matchedTurnIndex: claimedTurn.index,
        sourceSpan: span,
        similarityScore: 1,
        matchKind: hit.kind,
        explanation:
          hit.kind === "exact"
            ? `Exact match found in turn ${claimedTurn.index} (${claimedTurn.speakerLabel}).`
            : `Match found in turn ${claimedTurn.index} (${claimedTurn.speakerLabel}) after normalization; displaying the original passage.`,
      });
    }
  }

  /* ---- 2. exact / normalized match elsewhere in the transcript ---------- */
  const elsewhere: Located[] = [];
  for (const t of interview.turns) {
    if (claimedTurn && t.index === claimedTurn.index) continue;
    const hit = locateInTurn(t, candidate, candN);
    if (hit) elsewhere.push(hit);
  }
  if (elsewhere.length > 0) {
    const chosen = elsewhere.find((h) => h.turn.role === "participant") ?? elsewhere[0];
    const span = makeSpan(chosen.turn, chosen.start, chosen.end);
    if (chosen.kind === "normalized") {
      warnings.push(
        w("NORMALIZED_MATCH", "Matched after normalizing capitalization, whitespace and punctuation."),
      );
    }
    if (validTurn) {
      warnings.push(
        w(
          "WRONG_TURN",
          `The quotation was attributed to turn ${claimedTurnIndex} but was found in turn ${chosen.turn.index} (${chosen.turn.speakerLabel}).`,
        ),
      );
    }
    if (elsewhere.length > 1) {
      warnings.push(
        w(
          "AMBIGUOUS_LOCATION",
          `The same wording appears in ${elsewhere.length} turns (${elsewhere.map((h) => h.turn.index).join(", ")}). Confirm which one was meant.`,
        ),
      );
    }
    if (chosen.turn.role === "interviewer") {
      warnings.push(
        w(
          "INTERVIEWER_SPEECH",
          `The located text is spoken by the interviewer (${chosen.turn.speakerLabel}), not the participant.`,
        ),
      );
    }
    return base({
      status: "REVIEW",
      matchedTurnIndex: chosen.turn.index,
      sourceSpan: span,
      similarityScore: 1,
      matchKind: chosen.kind,
      explanation: validTurn
        ? `The wording exists in the transcript but not in the claimed turn. Correct location: turn ${chosen.turn.index}. Attribution needs review.`
        : `The claimed turn does not exist, but the wording was located in turn ${chosen.turn.index}. Attribution needs review.`,
    });
  }

  /* ---- 3. approximate match (claimed turn first, then all turns) -------- */
  let best: Approx | null = null;
  const order: Turn[] = [
    ...(claimedTurn ? [claimedTurn] : []),
    ...interview.turns.filter((t) => !claimedTurn || t.index !== claimedTurn.index),
  ];
  for (const t of order) {
    const a = approximateInTurn(t, candN, candTokens);
    if (a && (!best || a.similarity > best.similarity)) best = a;
  }

  if (best) {
    // Meaning risk is checked on the best window first. If that window is
    // clean, the window widened by one token on each side is checked too:
    // a removed negation ("I [don't] love doing that") can make the
    // best-scoring window skip the negation entirely.
    let risk = assessMeaningRisk(candTokens, best.windowTokens);
    let displaySpan = best.span;
    let adjacency = false;
    if (!risk.numberChanged && !risk.negationChanged) {
      const extRisk = assessMeaningRisk(candTokens, best.extendedWindowTokens);
      if (extRisk.numberChanged || extRisk.negationChanged) {
        risk = extRisk;
        displaySpan = best.extendedSpan;
        adjacency = true;
      }
    }
    const tokenTolerance = Math.max(1, Math.floor(candTokens.length * 0.25));
    const meaningRisk = risk.numberChanged || risk.negationChanged;
    // A near-match is "plausible" (and therefore REVIEW, never UNVERIFIED) when:
    //  - character similarity reaches the review threshold, or
    //  - only a word or two differ and the passage is otherwise similar, or
    //  - a number/negation differs and the passage is still reasonably similar.
    //    Meaning-changing edits can need several word edits ("showed up" ->
    //    "did not show up"), so the bar is lower when a meaning risk is present:
    //    sending it to a human is the conservative choice.
    const plausible =
      best.similarity >= threshold ||
      (best.tokenDistance <= tokenTolerance && best.similarity >= NEAR_MATCH_FLOOR) ||
      (meaningRisk && best.similarity >= MEANING_RISK_FLOOR);

    if (plausible) {
      warnings.push(
        w(
          "APPROXIMATE_MATCH",
          `Closest passage has character similarity ${best.similarity.toFixed(2)} and differs by ${best.tokenDistance} word edit${best.tokenDistance === 1 ? "" : "s"}. Approximate matches are never accepted automatically.`,
        ),
      );
      const adjNote = adjacency
        ? " The difference sits immediately next to the matched words, so the surrounding passage is shown."
        : "";
      if (risk.numberChanged) {
        warnings.push(
          w("MEANING_RISK_NUMBER", risk.details.filter((d) => d.startsWith("Numbers")).join(" ") + adjNote),
        );
      }
      if (risk.negationChanged) {
        warnings.push(
          w("MEANING_RISK_NEGATION", risk.details.filter((d) => !d.startsWith("Numbers")).join(" ") + adjNote),
        );
      }
      if (claimedTurn && best.turn.index !== claimedTurn.index) {
        warnings.push(
          w(
            "WRONG_TURN",
            `The closest passage is in turn ${best.turn.index}, not the claimed turn ${claimedTurnIndex}.`,
          ),
        );
      }
      if (best.turn.role === "interviewer") {
        warnings.push(
          w(
            "INTERVIEWER_SPEECH",
            `The closest passage is spoken by the interviewer (${best.turn.speakerLabel}).`,
          ),
        );
      }
      return base({
        status: "REVIEW",
        matchedTurnIndex: best.turn.index,
        sourceSpan: displaySpan,
        similarityScore: best.similarity,
        matchKind: "approximate",
        explanation: meaningRisk
          ? "A near-match exists, but the candidate changes a number or a negation relative to the source. This is a meaning risk: compare the original passage before using it."
          : "A close but inexact match exists. Compare the candidate with the original passage before using it as evidence.",
      });
    }

    if (best.similarity >= NEAR_MATCH_FLOOR) {
      warnings.push(
        w(
          "BELOW_THRESHOLD",
          `The closest passage (turn ${best.turn.index}) has similarity ${best.similarity.toFixed(2)}, below the ${threshold.toFixed(2)} review threshold.`,
        ),
      );
    }
    return base({
      status: "UNVERIFIED",
      matchedTurnIndex: null,
      sourceSpan: null,
      similarityScore: best.similarity,
      matchKind: "none",
      explanation:
        "The quotation could not be credibly located in the transcript. It must not be used as evidence.",
    });
  }

  return base({
    status: "UNVERIFIED",
    explanation: "The transcript has no turns to search.",
  });
}

/** Convenience wrapper for the documented input shape. */
export function verifyQuote(
  interviews: readonly Interview[],
  input: VerifyQuoteInput,
  options?: VerifyOptions,
): VerificationResult {
  const interview = interviews.find((i) => i.id === input.interviewId);
  if (!interview) {
    return {
      status: "UNVERIFIED",
      matchedTurnIndex: null,
      sourceSpan: null,
      similarityScore: 0,
      matchKind: "none",
      warnings: [{ code: "INVALID_TURN", message: `Interview ${input.interviewId} was not found.` }],
      explanation: "The referenced interview does not exist in the workspace.",
    };
  }
  return verifyQuoteInInterview(interview, input.candidateQuote, input.claimedTurnIndex, options);
}
