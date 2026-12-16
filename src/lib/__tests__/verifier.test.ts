import { describe, it, expect } from "vitest";
import { verifyQuote, verifyQuoteInInterview } from "@/lib/verifier";
import { normalize, normalizeWithMap, mapRangeToOriginal } from "@/lib/verifier/normalize";
import { charSimilarity } from "@/lib/verifier/similarity";
import { buildSampleInterview, buildReferenceFindings } from "@/data/sample";
import { EVALUATION_CASES } from "@/data/evaluation-cases";
import { VERIFIER_DEMOS } from "@/data/verifier-demos";

const interview = buildSampleInterview();

describe("normalization", () => {
  it("lower-cases, drops punctuation, collapses whitespace, maps curly apostrophes", () => {
    expect(normalize("  I’d   DEFINITELY use—that! ")).toBe("id definitely use that");
  });
  it("maps normalized ranges back to the original text", () => {
    const original = "Hello,   “World”!";
    const n = normalizeWithMap(original);
    expect(n.text).toBe("hello world");
    const r = mapRangeToOriginal(n, 6, 11);
    expect(original.slice(r.start, r.end)).toBe("World");
  });
  it("similarity is deterministic and symmetric", () => {
    expect(charSimilarity("abc", "abc")).toBe(1);
    expect(charSimilarity("kitten", "sitting")).toBe(charSimilarity("sitting", "kitten"));
    expect(charSimilarity("", "")).toBe(1);
  });
});

describe("verifier: evaluation cases (new, constructed for this repository)", () => {
  for (const c of EVALUATION_CASES) {
    it(`${c.id} ${c.category} -> ${c.expected}`, () => {
      const r = verifyQuoteInInterview(interview, c.quote, c.turnIndex);
      expect(r.status).toBe(c.expected);
      for (const wcode of c.expectWarnings ?? []) {
        expect(r.warnings.map((x) => x.code)).toContain(wcode);
      }
      if (c.expectTurn !== undefined) {
        expect(r.matchedTurnIndex).toBe(c.expectTurn);
      }
      if (r.status === "VERIFIED") {
        expect(r.sourceSpan).not.toBeNull();
        // the displayed passage is always the original transcript text
        const s = r.sourceSpan!;
        expect(interview.rawText.slice(s.absoluteStart, s.absoluteEnd)).toBe(s.text);
        expect(interview.turns[s.turnIndex - 1].text.slice(s.start, s.end)).toBe(s.text);
      }
    });
  }
});

describe("verifier: specific behaviours", () => {
  it("never returns VERIFIED for an approximate match, however similar", () => {
    // 0.93-0.99 similarity edits (as in the proposal's experiment) must still be REVIEW
    const r = verifyQuoteInInterview(
      interview,
      "The booking is annoying but the dropping out is what actually kills the games",
      10,
    );
    expect(r.status).toBe("REVIEW");
    expect(r.similarityScore).toBeGreaterThanOrEqual(0.9);
    expect(r.matchKind).toBe("approximate");
  });

  it("changed number: 'four' -> 'fourteen' keeps similarity > 0.9 but is REVIEW with a meaning-risk warning", () => {
    const r = verifyQuoteInInterview(interview, "only fourteen people showed up, so we cancelled", 10);
    expect(r.status).toBe("REVIEW");
    expect(r.similarityScore).toBeGreaterThan(0.9);
    expect(r.warnings.map((x) => x.code)).toContain("MEANING_RISK_NUMBER");
    expect(r.sourceSpan?.text).toContain("four people");
  });

  it("removed negation shows the surrounding source passage containing the negation", () => {
    const r = verifyQuoteInInterview(interview, "I love doing that", 22);
    expect(r.status).toBe("REVIEW");
    expect(r.sourceSpan?.text.toLowerCase()).toContain("don’t love doing that");
  });

  it("interviewer quotes are never VERIFIED even when verbatim", () => {
    const r = verifyQuoteInInterview(interview, "would you use it?", 23);
    expect(r.status).not.toBe("VERIFIED");
    expect(r.warnings.map((x) => x.code)).toContain("INTERVIEWER_SPEECH");
  });

  it("wrong turn returns the correct location", () => {
    const r = verifyQuoteInInterview(interview, "I feel like the bad guy", 2);
    expect(r.status).toBe("REVIEW");
    expect(r.matchedTurnIndex).toBe(20);
    expect(r.sourceSpan?.text).toBe("I feel like the bad guy");
  });

  it("does not match inside a longer word", () => {
    // "pitch" appears many times; "pitc" should not be a bounded match
    const r = verifyQuoteInInterview(interview, "find a pitc", 6);
    expect(r.status).not.toBe("VERIFIED");
  });

  it("handles non-integer / negative turn indexes without throwing", () => {
    expect(() => verifyQuoteInInterview(interview, "I feel like the bad guy", -1)).not.toThrow();
    expect(() => verifyQuoteInInterview(interview, "I feel like the bad guy", Number.NaN)).not.toThrow();
    const r = verifyQuoteInInterview(interview, "I feel like the bad guy", 2.5);
    expect(r.warnings.map((x) => x.code)).toContain("INVALID_TURN");
  });

  it("unknown interview id is UNVERIFIED", () => {
    const r = verifyQuote([interview], { interviewId: "nope", candidateQuote: "x y z", claimedTurnIndex: 1 });
    expect(r.status).toBe("UNVERIFIED");
  });

  it("empty transcript is UNVERIFIED without throwing", () => {
    const empty = { ...interview, turns: [], rawText: "" };
    const r = verifyQuoteInInterview(empty, "anything at all here", 1);
    expect(r.status).toBe("UNVERIFIED");
  });
});

describe("verifier: reference annotations and demo presets", () => {
  it("all seven reference findings verify against the sample transcript", () => {
    for (const f of buildReferenceFindings()) {
      const r = verifyQuoteInInterview(interview, f.quote, f.turnIndex);
      expect(r.status, `${f.id} should be VERIFIED: ${r.explanation}`).toBe("VERIFIED");
      expect(r.matchedTurnIndex).toBe(f.turnIndex);
    }
  });
  it("F5-F7 verify through normalization (curly apostrophes in the source)", () => {
    const byId = Object.fromEntries(buildReferenceFindings().map((f) => [f.id, f]));
    for (const id of ["F5", "F6", "F7"]) {
      const r = verifyQuoteInInterview(interview, byId[id].quote, byId[id].turnIndex);
      expect(r.matchKind).toBe("normalized");
      expect(r.sourceSpan?.text).toContain("’");
    }
  });
  it("the three playground presets produce their advertised statuses", () => {
    for (const d of VERIFIER_DEMOS) {
      const r = verifyQuoteInInterview(interview, d.quote, d.turnIndex);
      expect(r.status, d.label).toBe(d.expected);
    }
  });
});
