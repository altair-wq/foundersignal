import { describe, it, expect } from "vitest";
import { interviewIdsForSplit, loadDataset } from "@/lib/eval/dataset";
import { formatReport, goldAsModel, perturb, scoreRun } from "@/lib/eval/score";

/**
 * The scorer is tested on itself before any model is measured with it: gold fed back as if it
 * were model output must read 1.0 everywhere, and a deliberately damaged copy must drop.
 * Neither is a model result.
 */
const ds = loadDataset();
const all = interviewIdsForSplit(ds, "all");

describe("evaluation scorer", () => {
  const perfect = goldAsModel(ds, all);
  const A = scoreRun(ds, perfect.extraction, perfect.classification, "self-test A");

  it("reads 1.0 on perfect input (ceiling)", () => {
    expect(A.findingPrecision).toBe(1);
    expect(A.findingRecall).toBe(1);
    expect(A.classification.accuracyAll).toBe(1);
    expect(A.classification.labelsMissing).toBe(0);
    expect(A.quoteVerification.displayed).toBe(A.quoteVerification.modelFindings);
    expect(A.contradictions.surfaced).toBe(A.contradictions.total);
    for (const [H, row] of Object.entries(A.hypothesisStatus)) {
      expect(row.model, H).toBe(row.expected);
      expect(row.expected, H).toBe(ds.hypotheses.expectedStatus[H]);
    }
  });

  it("drops on a deliberately damaged copy, and never displays the fabricated quote", () => {
    const damaged = perturb(ds, perfect.extraction, perfect.classification);
    const B = scoreRun(ds, damaged.extraction, damaged.classification, "self-test B");
    expect(B.findingPrecision!).toBeLessThan(A.findingPrecision!);
    expect(B.findingRecall!).toBeLessThan(A.findingRecall!);
    expect(B.classification.accuracyAll!).toBeLessThan(1);
    expect(B.contradictions.surfaced).toBeLessThan(A.contradictions.surfaced);
    expect(B.errorBuckets.hallucinatedNothingSimilar).toBeGreaterThan(0);
    expect(B.errorBuckets.findingMistyped).toBeGreaterThan(0);
    expect(B.errorBuckets.displayedButNotGold).toBeGreaterThan(0);
    expect(B.quoteVerification.reviewFlaggedMeaningRisk).toBeGreaterThan(0);
    // the span-only numbers sit above the strict ones: the difference is the mistyped bucket
    expect(B.findingPrecisionSpanOnly!).toBeGreaterThanOrEqual(B.findingPrecision!);
    expect(B.findingRecallSpanOnly!).toBeGreaterThanOrEqual(B.findingRecall!);
    expect(formatReport(B, ds.hypotheses.targetsFromProposal)).toContain("SCORES self-test B");
  });

  it("scores a split on its own and recomputes the expected status over the scored interviews", () => {
    const held = interviewIdsForSplit(ds, "held_out");
    const h = goldAsModel(ds, held);
    const S = scoreRun(ds, h.extraction, h.classification, "held-out");
    expect(S.interviewsScored).toEqual(held);
    expect(S.contradictions.scored).toBeLessThan(S.contradictions.total);
    expect(S.contradictions.surfaced).toBe(S.contradictions.scored);
    for (const row of Object.values(S.hypothesisStatus)) expect(row.model).toBe(row.expected);
  });
});
