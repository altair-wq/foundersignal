/**
 * Scorer for model outputs against the gold evaluation set. Pure: no I/O.
 *
 * Implements the proposal's measures (Section 5D):
 *  1. unverified quotes displayed            - 0 by construction: only VERIFIED findings are displayed
 *  2. finding precision / recall             - displayed findings matched to gold by type + span overlap >= 0.5
 *  3. classification accuracy                - model relation vs gold relation on matched findings x hypotheses
 *  4. hypothesis status                      - status rule on model labels vs the rule on gold labels
 *  5. planted contradictions surfaced        - both findings of a pair found and labelled as gold says
 * plus the error buckets promised for the error analysis.
 *
 * Matching rule: a displayed model finding matches a gold finding when it was located in the
 * same turn and its verified span covers at least MATCH_COVERAGE of the gold quote. "Strict"
 * additionally requires the same finding type (the proposal's rule); "span-only" ignores type and
 * is used to count mistyped findings and to evaluate labels.
 */
import { computeStatus } from "@/lib/hypothesis";
import type { FindingType, HypothesisStatus, Relation, VerificationResult } from "@/lib/types";
import { verifyQuoteInInterview } from "@/lib/verifier";
import type { EvalDataset, GoldInterview } from "./dataset";

export const MATCH_COVERAGE = 0.5;
/** An UNVERIFIED finding whose closest passage scores at least this is "quote altered", below it "hallucinated". */
export const CLOSE_PASSAGE_FLOOR = 0.6;

export interface ModelFinding {
  id?: string;
  type: FindingType;
  claim: string;
  quote: string;
  turnIndex: number;
}
export interface ExtractionOutput {
  interviewId: string;
  findings: ModelFinding[];
}
export interface ModelLabel {
  /** Position of the finding in the extraction output. */
  findingIndex: number;
  hypothesisId: string;
  relation: Relation;
  reasoning?: string;
  nextQuestion?: string;
}
export interface ClassificationOutput {
  interviewId: string;
  labels: ModelLabel[];
}

export interface InterviewScore {
  modelFindings: number;
  displayed: number;
  review: number;
  reviewFlaggedMeaningRisk: number;
  unverified: number;
  matchedStrict: number;
  matchedSpan: number;
  gold: number;
  mistyped: string[];
  extraDisplayed: string[];
  missedGold: string[];
  quoteAlteredReview: number[];
  quoteAlteredUnverified: number[];
  hallucinated: number[];
  verifications: { index: number; status: string; similarity: number; matchedTurn: number | null; warnings: string[] }[];
}

export interface PairResult {
  id: string;
  hypothesis: string;
  scored: boolean;
  surfaced: boolean;
  supports: string;
  contradicts: string;
}

export interface RunScores {
  label: string;
  interviewsScored: string[];
  unverifiedQuotesDisplayed: 0;
  quoteVerification: {
    modelFindings: number;
    displayed: number;
    review: number;
    reviewFlaggedMeaningRisk: number;
    unverified: number;
    misquoteRate: number | null;
  };
  findingPrecision: number | null;
  findingRecall: number | null;
  findingPrecisionSpanOnly: number | null;
  findingRecallSpanOnly: number | null;
  errorBuckets: {
    quoteAlteredReview: number;
    quoteAlteredUnverifiedClose: number;
    hallucinatedNothingSimilar: number;
    findingMistyped: number;
    displayedButNotGold: number;
    goldMissed: number;
  };
  classification: {
    present: boolean;
    accuracyAll: number | null;
    nAll: number;
    accuracyRelevant: number | null;
    nRelevant: number;
    labelsMissing: number;
    confusion: Record<string, number>;
  };
  hypothesisStatus: Record<string, { model: HypothesisStatus; expected: HypothesisStatus; perInterview: Record<string, string> }>;
  contradictions: { surfaced: number; scored: number; total: number; detail: PairResult[] };
  perInterview: Record<string, InterviewScore>;
  /** Per interview: model index -> gold id, under the span-only and the strict (type + span) rule. */
  matches: Record<string, { span: [number, string][]; strict: [number, string][] }>;
}

interface Span {
  turn: number;
  start: number;
  end: number;
}

function coverage(model: Span, gold: Span): number {
  if (model.turn !== gold.turn) return 0;
  const inter = Math.max(0, Math.min(model.end, gold.end) - Math.max(model.start, gold.start));
  return inter / Math.max(1, gold.end - gold.start);
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function ratio(a: number, b: number): number | null {
  return b > 0 ? round3(a / b) : null;
}

function hasMeaningRisk(v: VerificationResult): boolean {
  return v.warnings.some((w) => w.code === "MEANING_RISK_NUMBER" || w.code === "MEANING_RISK_NEGATION");
}

/** Absolute spans of the gold quotes; throws if a gold quote does not verify exactly (dataset integrity). */
export function goldSpans(ds: EvalDataset, gold: GoldInterview): Map<string, Span> {
  const interview = ds.interviews.get(gold.interviewId);
  if (!interview) throw new Error(`no transcript for ${gold.interviewId}`);
  const out = new Map<string, Span>();
  for (const g of gold.findings) {
    const v = verifyQuoteInInterview(interview, g.quote, g.turnIndex);
    if (v.status !== "VERIFIED" || !v.sourceSpan || v.matchedTurnIndex !== g.turnIndex) {
      throw new Error(`gold quote ${gold.interviewId}/${g.id} does not verify at turn ${g.turnIndex} (${v.status})`);
    }
    out.set(g.id, { turn: g.turnIndex, start: v.sourceSpan.absoluteStart, end: v.sourceSpan.absoluteEnd });
  }
  return out;
}

/** Greedy one-to-one matching of displayed model findings to gold findings. Returns modelIndex -> goldId. */
function matchToGold(
  findings: ModelFinding[],
  verifications: VerificationResult[],
  gold: GoldInterview,
  spans: Map<string, Span>,
  requireType: boolean,
): Map<number, string> {
  const cands: { cov: number; i: number; gid: string }[] = [];
  findings.forEach((f, i) => {
    const v = verifications[i];
    if (v.status !== "VERIFIED" || !v.sourceSpan || v.matchedTurnIndex === null) return;
    const ms: Span = { turn: v.matchedTurnIndex, start: v.sourceSpan.absoluteStart, end: v.sourceSpan.absoluteEnd };
    for (const g of gold.findings) {
      if (requireType && f.type !== g.type) continue;
      const cov = coverage(ms, spans.get(g.id)!);
      if (cov >= MATCH_COVERAGE) cands.push({ cov, i, gid: g.id });
    }
  });
  // highest coverage first; ties broken by model index then gold order, so results are deterministic
  const goldOrder = new Map(gold.findings.map((g, k) => [g.id, k]));
  cands.sort((a, b) => b.cov - a.cov || a.i - b.i || goldOrder.get(a.gid)! - goldOrder.get(b.gid)!);
  const usedM = new Set<number>();
  const usedG = new Set<string>();
  const matches = new Map<number, string>();
  for (const c of cands) {
    if (usedM.has(c.i) || usedG.has(c.gid)) continue;
    usedM.add(c.i);
    usedG.add(c.gid);
    matches.set(c.i, c.gid);
  }
  return matches;
}

export function scoreRun(
  ds: EvalDataset,
  extraction: Map<string, ExtractionOutput>,
  classification: Map<string, ClassificationOutput | null>,
  label = "",
): RunScores {
  const hypIds = ds.hypotheses.hypotheses.map((h) => h.id);
  const per: Record<string, InterviewScore> = {};
  const tally = {
    model: 0, displayed: 0, review: 0, flagged: 0, unverified: 0, matchedStrict: 0, matchedSpan: 0, gold: 0,
    mistyped: 0, extras: 0, missed: 0, alteredReview: 0, alteredUnv: 0, halluc: 0,
  };
  /** (interviewId, goldId) -> model index, span-only matches */
  const matchedPairs = new Map<string, number>();
  const matchesOut: RunScores["matches"] = {};
  /** (interviewId, modelIndex, hypothesisId) -> relation */
  const modelLabels = new Map<string, Relation>();
  const clsPresent = Array.from(extraction.keys()).some((id) => classification.get(id));

  for (const [iid, ext] of extraction) {
    const interview = ds.interviews.get(iid);
    const gold = ds.gold.get(iid);
    if (!interview || !gold) throw new Error(`unknown interview ${iid}`);
    const spans = goldSpans(ds, gold);
    const verifications = ext.findings.map((f) => verifyQuoteInInterview(interview, f.quote, f.turnIndex));
    const strict = matchToGold(ext.findings, verifications, gold, spans, true);
    const span = matchToGold(ext.findings, verifications, gold, spans, false);
    const gtype = new Map(gold.findings.map((g) => [g.id, g.type]));
    const displayedIdx = verifications.map((v, i) => (v.status === "VERIFIED" ? i : -1)).filter((i) => i >= 0);
    const mistyped = Array.from(span.entries())
      .filter(([i, gid]) => ext.findings[i].type !== gtype.get(gid))
      .map(([i, gid]) => `${ext.findings[i].type}!=${gtype.get(gid)} @${gid}`);
    const extras = displayedIdx.filter((i) => !span.has(i)).map((i) => ext.findings[i].quote.slice(0, 60));
    const matchedGold = new Set(span.values());
    const missed = gold.findings.filter((g) => !matchedGold.has(g.id)).map((g) => g.id);
    const reviewIdx = verifications.map((v, i) => (v.status === "REVIEW" ? i : -1)).filter((i) => i >= 0);
    const unvClose = verifications
      .map((v, i) => (v.status === "UNVERIFIED" && v.similarityScore >= CLOSE_PASSAGE_FLOOR ? i : -1))
      .filter((i) => i >= 0);
    const halluc = verifications
      .map((v, i) => (v.status === "UNVERIFIED" && v.similarityScore < CLOSE_PASSAGE_FLOOR ? i : -1))
      .filter((i) => i >= 0);
    const flagged = reviewIdx.filter((i) => hasMeaningRisk(verifications[i])).length;

    per[iid] = {
      modelFindings: ext.findings.length,
      displayed: displayedIdx.length,
      review: reviewIdx.length,
      reviewFlaggedMeaningRisk: flagged,
      unverified: unvClose.length + halluc.length,
      matchedStrict: strict.size,
      matchedSpan: span.size,
      gold: gold.findings.length,
      mistyped,
      extraDisplayed: extras,
      missedGold: missed,
      quoteAlteredReview: reviewIdx,
      quoteAlteredUnverified: unvClose,
      hallucinated: halluc,
      verifications: verifications.map((v, i) => ({
        index: i,
        status: v.status,
        similarity: v.similarityScore,
        matchedTurn: v.matchedTurnIndex,
        warnings: v.warnings.map((w) => w.code),
      })),
    };
    tally.model += ext.findings.length;
    tally.displayed += displayedIdx.length;
    tally.review += reviewIdx.length;
    tally.flagged += flagged;
    tally.unverified += unvClose.length + halluc.length;
    tally.matchedStrict += strict.size;
    tally.matchedSpan += span.size;
    tally.gold += gold.findings.length;
    tally.mistyped += mistyped.length;
    tally.extras += extras.length;
    tally.missed += missed.length;
    tally.alteredReview += reviewIdx.length;
    tally.alteredUnv += unvClose.length;
    tally.halluc += halluc.length;
    for (const [i, gid] of span) matchedPairs.set(`${iid}|${gid}`, i);
    matchesOut[iid] = { span: Array.from(span.entries()), strict: Array.from(strict.entries()) };
    const cl = classification.get(iid);
    if (cl) for (const row of cl.labels) modelLabels.set(`${iid}|${row.findingIndex}|${row.hypothesisId}`, row.relation);
  }

  /* ---- classification accuracy on span-matched findings ---- */
  const confusion: Record<string, number> = {};
  let accN = 0, accOk = 0, relN = 0, relOk = 0, missing = 0;
  if (clsPresent) {
    for (const [key, i] of matchedPairs) {
      const [iid, gid] = key.split("|");
      const gold = ds.gold.get(iid)!;
      for (const h of gold.hypotheses) {
        const gl = h.goldLabels[gid];
        const ml = modelLabels.get(`${iid}|${i}|${h.id}`);
        if (ml === undefined) {
          missing += 1;
          continue;
        }
        confusion[`${gl}->${ml}`] = (confusion[`${gl}->${ml}`] ?? 0) + 1;
        accN += 1;
        if (gl === ml) accOk += 1;
        if (gl !== "NOT_RELEVANT") {
          relN += 1;
          if (gl === ml) relOk += 1;
        }
      }
    }
  }

  /* ---- hypothesis status from model labels on displayed findings ---- */
  const hypothesisStatus: RunScores["hypothesisStatus"] = {};
  if (clsPresent) {
    for (const H of hypIds) {
      const modelSupport = new Set<string>();
      const modelContra = new Set<string>();
      const expSupport = new Set<string>();
      const expContra = new Set<string>();
      const perInterview: Record<string, string> = {};
      for (const [iid, ext] of extraction) {
        const gold = ds.gold.get(iid)!;
        const gh = gold.hypotheses.find((h) => h.id === H)!;
        if (Object.values(gh.goldLabels).includes("SUPPORTS")) expSupport.add(iid);
        if (Object.values(gh.goldLabels).includes("CONTRADICTS")) expContra.add(iid);
        let s = false, c = false;
        ext.findings.forEach((_, i) => {
          if (per[iid].verifications[i].status !== "VERIFIED") return; // only displayed findings count
          const ml = modelLabels.get(`${iid}|${i}|${H}`);
          if (ml === "SUPPORTS") s = true;
          if (ml === "CONTRADICTS") c = true;
        });
        if (s) modelSupport.add(iid);
        if (c) modelContra.add(iid);
        perInterview[iid] = s && c ? "MIXED" : s ? "SUPPORTS" : c ? "CONTRADICTS" : "INSUFFICIENT";
      }
      hypothesisStatus[H] = {
        model: computeStatus(modelSupport, modelContra),
        expected: computeStatus(expSupport, expContra), // over the SCORED interviews
        perInterview,
      };
    }
  }

  /* ---- planted contradictions ---- */
  const detail: PairResult[] = ds.hypotheses.plantedContradictions.map((p) => {
    const side = (ref: string, want: Relation): string => {
      const [iid, fid] = ref.split("/");
      if (!extraction.has(iid)) return "not scored";
      const i = matchedPairs.get(`${iid}|${fid}`);
      if (i === undefined) return "finding missing";
      if (!clsPresent) return "found (no labels)";
      const ml = modelLabels.get(`${iid}|${i}|${p.hypothesis}`);
      return ml === want ? "ok" : `labelled ${ml ?? "nothing"}`;
    };
    const s = side(p.supports, "SUPPORTS");
    const c = side(p.contradicts, "CONTRADICTS");
    const scored = s !== "not scored" && c !== "not scored";
    return { id: p.id, hypothesis: p.hypothesis, scored, surfaced: scored && s === "ok" && c === "ok", supports: s, contradicts: c };
  });
  const scoredPairs = detail.filter((d) => d.scored);

  return {
    label,
    interviewsScored: Array.from(extraction.keys()),
    unverifiedQuotesDisplayed: 0,
    quoteVerification: {
      modelFindings: tally.model,
      displayed: tally.displayed,
      review: tally.review,
      reviewFlaggedMeaningRisk: tally.flagged,
      unverified: tally.unverified,
      misquoteRate: tally.model ? round3(1 - tally.displayed / tally.model) : null,
    },
    findingPrecision: ratio(tally.matchedStrict, tally.displayed),
    findingRecall: ratio(tally.matchedStrict, tally.gold),
    findingPrecisionSpanOnly: ratio(tally.matchedSpan, tally.displayed),
    findingRecallSpanOnly: ratio(tally.matchedSpan, tally.gold),
    errorBuckets: {
      quoteAlteredReview: tally.alteredReview,
      quoteAlteredUnverifiedClose: tally.alteredUnv,
      hallucinatedNothingSimilar: tally.halluc,
      findingMistyped: tally.mistyped,
      displayedButNotGold: tally.extras,
      goldMissed: tally.missed,
    },
    classification: {
      present: clsPresent,
      accuracyAll: ratio(accOk, accN),
      nAll: accN,
      accuracyRelevant: ratio(relOk, relN),
      nRelevant: relN,
      labelsMissing: missing,
      confusion,
    },
    hypothesisStatus,
    contradictions: { surfaced: scoredPairs.filter((d) => d.surfaced).length, scored: scoredPairs.length, total: detail.length, detail },
    perInterview: per,
    matches: matchesOut,
  };
}

/* ------------------------------------------------------------------ */
/* Reporting                                                           */
/* ------------------------------------------------------------------ */

const fmt = (x: number | null | undefined): string => (x === null || x === undefined ? "-" : x.toFixed(2));

export function formatReport(res: RunScores, targets: Record<string, unknown>): string {
  const t = targets as Record<string, number>;
  const q = res.quoteVerification;
  const lines: string[] = [];
  lines.push(`SCORES ${res.label}  interviews: ${res.interviewsScored.join(", ")}`);
  lines.push(
    `model findings ${q.modelFindings}: displayed ${q.displayed} (VERIFIED) | review ${q.review} (${q.reviewFlaggedMeaningRisk} flagged meaning-risk) | unverified ${q.unverified}`,
  );
  lines.push(
    `  unverified quotes displayed: 0   target ${t.unverified_quotes_displayed}   | misquote rate (not VERIFIED): ${fmt(q.misquoteRate)}`,
  );
  lines.push(
    `  finding precision ${fmt(res.findingPrecision)}  target >= ${t.finding_precision_min}   | recall ${fmt(res.findingRecall)}  target >= ${t.finding_recall_min}` +
      `   (proposal rule: same type + span coverage >= ${MATCH_COVERAGE}; span-only: P ${fmt(res.findingPrecisionSpanOnly)} R ${fmt(res.findingRecallSpanOnly)})`,
  );
  const e = res.errorBuckets;
  lines.push(
    `  error buckets: quote altered -> review ${e.quoteAlteredReview}, quote altered -> unverified (close passage) ${e.quoteAlteredUnverifiedClose}, ` +
      `hallucinated (nothing similar) ${e.hallucinatedNothingSimilar}, mistyped ${e.findingMistyped}, displayed but not in gold ${e.displayedButNotGold}, gold missed ${e.goldMissed}`,
  );
  const c = res.classification;
  if (c.present) {
    lines.push(
      `  classification accuracy ${fmt(c.accuracyAll)} on ${c.nAll} (finding x hypothesis)  target >= ${t.classification_accuracy_min}` +
        `   | on gold-relevant only ${fmt(c.accuracyRelevant)} on ${c.nRelevant}` +
        (c.labelsMissing ? `   | labels missing ${c.labelsMissing}` : ""),
    );
    const conf = Object.entries(c.confusion).sort().map(([k, v]) => `${k} ${v}`).join(", ");
    if (conf) lines.push(`  confusion (gold->model): ${conf}`);
    lines.push("  hypothesis status (model vs expected over scored interviews):");
    for (const [H, row] of Object.entries(res.hypothesisStatus)) {
      lines.push(`    ${H}: model ${row.model.padEnd(12)} expected ${row.expected.padEnd(12)} ${row.model === row.expected ? "ok" : "MISMATCH"}`);
    }
  } else {
    lines.push("  classification: no classification outputs - status and label metrics skipped");
  }
  const cd = res.contradictions;
  lines.push(
    `  planted contradictions surfaced: ${cd.surfaced} / ${cd.scored} scored (of ${cd.total} planted)   target >= ${t.planted_contradictions_surfaced_min} of ${t.planted_contradictions_total} on the full set, >= ${Math.round((t.planted_contradictions_min_ratio ?? 0.75) * 100)}% of the pairs scored`,
  );
  for (const p of cd.detail) {
    if (p.scored) lines.push(`    ${p.id} (${p.hypothesis}): ${p.surfaced ? "surfaced" : "NOT surfaced"}  [supports side: ${p.supports}; contradicts side: ${p.contradicts}]`);
  }
  lines.push(
    "  per interview: " +
      Object.entries(res.perInterview)
        .map(([iid, r]) => `${iid} ${r.matchedStrict}/${r.gold} gold found, ${r.displayed} displayed, ${r.review} review, ${r.unverified} unverified`)
        .join("; "),
  );
  for (const [iid, r] of Object.entries(res.perInterview)) {
    const notes: string[] = [];
    if (r.mistyped.length) notes.push("mistyped: " + r.mistyped.join(", "));
    if (r.missedGold.length) notes.push("missed: " + r.missedGold.join(", "));
    if (r.extraDisplayed.length) notes.push("extra displayed: " + r.extraDisplayed.map((x) => JSON.stringify(x)).join(" / "));
    if (notes.length) lines.push(`    ${iid}: ${notes.join("; ")}`);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Self-test helpers (also used by the test suite)                     */
/* ------------------------------------------------------------------ */

/** Perfect outputs derived from gold: proves the scorer's ceiling is 1.0. Never a model result. */
export function goldAsModel(ds: EvalDataset, ids: string[]): {
  extraction: Map<string, ExtractionOutput>;
  classification: Map<string, ClassificationOutput | null>;
} {
  const extraction = new Map<string, ExtractionOutput>();
  const classification = new Map<string, ClassificationOutput | null>();
  for (const iid of ids) {
    const g = ds.gold.get(iid)!;
    extraction.set(iid, {
      interviewId: iid,
      findings: g.findings.map((f) => ({ id: f.id, type: f.type, claim: f.claim, quote: f.quote, turnIndex: f.turnIndex })),
    });
    const labels: ModelLabel[] = [];
    g.findings.forEach((f, i) => {
      for (const h of g.hypotheses) labels.push({ findingIndex: i, hypothesisId: h.id, relation: h.goldLabels[f.id], reasoning: "gold", nextQuestion: "" });
    });
    classification.set(iid, { interviewId: iid, labels });
  }
  return { extraction, classification };
}

/**
 * Deterministic damage so the metrics visibly move: drop the last finding, paraphrase the first
 * quote, change one number word, mistype one finding, add a fabricated finding and a verified-but-
 * trivial fragment, flip the first supporting label.
 */
export function perturb(
  ds: EvalDataset,
  extraction: Map<string, ExtractionOutput>,
  classification: Map<string, ClassificationOutput | null>,
): { extraction: Map<string, ExtractionOutput>; classification: Map<string, ClassificationOutput | null> } {
  const ext = new Map<string, ExtractionOutput>();
  const cls = new Map<string, ClassificationOutput | null>();
  const swaps: [string, string][] = [["two", "three"], ["four", "five"], ["three", "four"], ["nine", "ten"], ["ten", "eleven"]];
  for (const [iid, e] of extraction) {
    const fs = e.findings.map((f) => ({ ...f }));
    fs.pop();
    fs[0].quote = "The participant said " + fs[0].quote.slice(0, 40);
    let changed = false;
    for (const f of fs.slice(1)) {
      for (const [a, b] of swaps) {
        if (f.quote.includes(` ${a} `)) {
          f.quote = f.quote.replace(` ${a} `, ` ${b} `);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
    if (fs.length > 2) fs[2].type = fs[2].type === "discount" ? "problem" : "discount";
    fs.push({ type: "problem", claim: "Fabricated", quote: "Booking a pitch is the single biggest problem we have", turnIndex: 2 });
    const p1 = ds.interviews.get(iid)!.turns.find((t) => t.role === "participant")!;
    fs.push({ type: "problem", claim: "Trivial fragment", quote: p1.text.split(/\s+/).slice(0, 3).join(" "), turnIndex: p1.index });
    ext.set(iid, { interviewId: iid, findings: fs });
    const c = classification.get(iid);
    if (c) {
      const rows = c.labels.filter((r) => r.findingIndex < fs.length - 2).map((r) => ({ ...r }));
      const first = rows.find((r) => r.relation === "SUPPORTS");
      if (first) first.relation = "CONTRADICTS";
      cls.set(iid, { interviewId: iid, labels: rows });
    } else cls.set(iid, null);
  }
  return { extraction: ext, classification: cls };
}
