import { describe, it, expect } from "vitest";
import { analyzeHypothesis, computeStatus } from "@/lib/hypothesis";
import type { Classification, Finding, VerificationResult } from "@/lib/types";
import { buildSampleInterview, buildReferenceFindings, buildReferenceClassifications } from "@/data/sample";
import { verifyQuoteInInterview } from "@/lib/verifier";

const ok: VerificationResult = {
  status: "VERIFIED",
  matchedTurnIndex: 2,
  sourceSpan: null,
  similarityScore: 1,
  warnings: [],
  explanation: "",
  matchKind: "exact",
};
const review: VerificationResult = { ...ok, status: "REVIEW", matchKind: "approximate", similarityScore: 0.95 };

function finding(id: string, interviewId: string): Finding {
  return { id, interviewId, type: "problem", claim: id, quote: id, turnIndex: 2, origin: "manual" };
}
function cls(findingId: string, relation: Classification["relation"]): Classification {
  return { hypothesisId: "H", findingId, relation, reasoning: "r", origin: "manual" };
}

describe("status rule", () => {
  it("computeStatus follows the stated rule", () => {
    expect(computeStatus(new Set(["a", "b"]), new Set())).toBe("SUPPORTED");
    expect(computeStatus(new Set(), new Set(["a", "b"]))).toBe("CONTRADICTED");
    expect(computeStatus(new Set(["a"]), new Set(["a"]))).toBe("MIXED");
    expect(computeStatus(new Set(["a"]), new Set())).toBe("INSUFFICIENT");
    expect(computeStatus(new Set(), new Set())).toBe("INSUFFICIENT");
    expect(computeStatus(new Set(["a", "b"]), new Set(["c"]))).toBe("MIXED");
  });

  it("1. supporting evidence from one interview only -> INSUFFICIENT", () => {
    const findings = [finding("f1", "i1"), finding("f2", "i1")];
    const a = analyzeHypothesis({
      hypothesisId: "H",
      findings,
      classifications: [cls("f1", "SUPPORTS"), cls("f2", "SUPPORTS")],
      verificationById: { f1: ok, f2: ok },
    });
    expect(a.status).toBe("INSUFFICIENT");
    expect(a.supportingInterviews).toEqual(["i1"]);
  });

  it("2. supporting evidence from two distinct interviews -> SUPPORTED", () => {
    const findings = [finding("f1", "i1"), finding("f2", "i2")];
    const a = analyzeHypothesis({
      hypothesisId: "H",
      findings,
      classifications: [cls("f1", "SUPPORTS"), cls("f2", "SUPPORTS")],
      verificationById: { f1: ok, f2: ok },
    });
    expect(a.status).toBe("SUPPORTED");
  });

  it("3. contradicting evidence from two distinct interviews -> CONTRADICTED", () => {
    const findings = [finding("f1", "i1"), finding("f2", "i2")];
    const a = analyzeHypothesis({
      hypothesisId: "H",
      findings,
      classifications: [cls("f1", "CONTRADICTS"), cls("f2", "CONTRADICTS")],
      verificationById: { f1: ok, f2: ok },
    });
    expect(a.status).toBe("CONTRADICTED");
  });

  it("4. mixed evidence within one interview -> MIXED", () => {
    const findings = [finding("f1", "i1"), finding("f2", "i1")];
    const a = analyzeHypothesis({
      hypothesisId: "H",
      findings,
      classifications: [cls("f1", "SUPPORTS"), cls("f2", "CONTRADICTS")],
      verificationById: { f1: ok, f2: ok },
    });
    expect(a.status).toBe("MIXED");
  });

  it("5. irrelevant findings only -> INSUFFICIENT", () => {
    const findings = [finding("f1", "i1"), finding("f2", "i2")];
    const a = analyzeHypothesis({
      hypothesisId: "H",
      findings,
      classifications: [cls("f1", "NOT_RELEVANT"), cls("f2", "NOT_RELEVANT")],
      verificationById: { f1: ok, f2: ok },
    });
    expect(a.status).toBe("INSUFFICIENT");
    expect(a.notRelevant).toHaveLength(2);
  });

  it("6. unverified evidence is excluded from counts", () => {
    const findings = [finding("f1", "i1"), finding("f2", "i2")];
    const a = analyzeHypothesis({
      hypothesisId: "H",
      findings,
      classifications: [cls("f1", "SUPPORTS"), cls("f2", "SUPPORTS")],
      verificationById: { f1: ok, f2: review },
    });
    expect(a.status).toBe("INSUFFICIENT");
    expect(a.excluded.map((e) => e.finding.id)).toEqual(["f2"]);
    expect(a.supporting).toHaveLength(1);
  });

  it("7. multiple findings from one interview are not double-counted", () => {
    const findings = [finding("f1", "i1"), finding("f2", "i1"), finding("f3", "i1")];
    const a = analyzeHypothesis({
      hypothesisId: "H",
      findings,
      classifications: [cls("f1", "SUPPORTS"), cls("f2", "SUPPORTS"), cls("f3", "SUPPORTS")],
      verificationById: { f1: ok, f2: ok, f3: ok },
    });
    expect(a.supporting).toHaveLength(3);
    expect(a.supportingInterviews).toHaveLength(1);
    expect(a.status).toBe("INSUFFICIENT");
  });

  it("ignores classifications for other hypotheses and unknown findings", () => {
    const findings = [finding("f1", "i1")];
    const a = analyzeHypothesis({
      hypothesisId: "H",
      findings,
      classifications: [
        { ...cls("f1", "SUPPORTS"), hypothesisId: "OTHER" },
        cls("ghost", "SUPPORTS"),
      ],
      verificationById: { f1: ok },
    });
    expect(a.status).toBe("INSUFFICIENT");
    expect(a.unclassifiedFindingIds).toEqual(["f1"]);
  });
});

describe("sample hypothesis end to end", () => {
  it("H1 is MIXED using the real verifier on the reference annotations", () => {
    const interview = buildSampleInterview();
    const findings = buildReferenceFindings();
    const verificationById = Object.fromEntries(
      findings.map((f) => [f.id, verifyQuoteInInterview(interview, f.quote, f.turnIndex)]),
    );
    const a = analyzeHypothesis({
      hypothesisId: "H1",
      findings,
      classifications: buildReferenceClassifications(),
      verificationById,
    });
    expect(a.status).toBe("MIXED");
    expect(a.supporting.map((s) => s.finding.id)).toEqual(["F1", "F2"]);
    expect(a.contradicting.map((s) => s.finding.id)).toEqual(["F3", "F4"]);
    expect(a.notRelevant.map((s) => s.finding.id)).toEqual(["F5", "F6", "F7"]);
    expect(a.excluded).toHaveLength(0);
    expect(a.supportingInterviews).toEqual(["int-001"]);
    expect(a.contradictingInterviews).toEqual(["int-001"]);
  });
});
