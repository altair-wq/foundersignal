import { describe, it, expect } from "vitest";
import { loadDataset } from "@/lib/eval/dataset";
import { goldSpans } from "@/lib/eval/score";
import { computeStatus } from "@/lib/hypothesis";
import { verifyQuoteInInterview } from "@/lib/verifier";

/**
 * Integrity of data/evaluation: the gold must pass the verifier exactly, labels must be
 * consistent with the status rule, and the planted contradiction pairs must point at findings
 * labelled the way the pair claims. Run before any model run.
 */
const ds = loadDataset();

describe("evaluation dataset", () => {
  it("has eight interviews with a dev / held-out split that covers them all", () => {
    expect(ds.gold.size).toBe(8);
    const all = [...ds.hypotheses.split.dev, ...ds.hypotheses.split.held_out].sort();
    expect(all).toEqual(Array.from(ds.gold.keys()).sort());
    for (const g of ds.gold.values()) {
      expect(ds.hypotheses.split[g.split]).toContain(g.interviewId);
    }
  });

  for (const g of ds.gold.values()) {
    it(`${g.interviewId}: every gold quote verifies exactly at its stated participant turn`, () => {
      const interview = ds.interviews.get(g.interviewId)!;
      for (const f of g.findings) {
        const v = verifyQuoteInInterview(interview, f.quote, f.turnIndex);
        expect(v.status, `${g.interviewId}/${f.id}`).toBe("VERIFIED");
        expect(v.matchKind, `${g.interviewId}/${f.id}`).toBe("exact");
        expect(v.matchedTurnIndex).toBe(f.turnIndex);
        expect(interview.turns[f.turnIndex - 1].role).toBe("participant");
        expect(f.quote.length).toBeLessThanOrEqual(400);
        expect(f.claim.length).toBeLessThanOrEqual(200);
      }
      expect(goldSpans(ds, g).size).toBe(g.findings.length);
    });

    it(`${g.interviewId}: labels cover every finding and per-interview statuses follow the rule`, () => {
      const ids = g.findings.map((f) => f.id).sort();
      for (const h of g.hypotheses) {
        expect(Object.keys(h.goldLabels).sort()).toEqual(ids);
        const labels = Object.values(h.goldLabels);
        const s = labels.includes("SUPPORTS");
        const c = labels.includes("CONTRADICTS");
        const expected = s && c ? "MIXED" : s ? "SUPPORTS" : c ? "CONTRADICTS" : "INSUFFICIENT";
        expect(h.goldStatus, `${g.interviewId}/${h.id}`).toBe(expected);
      }
    });
  }

  it("planted contradiction pairs reference findings labelled as the pair claims", () => {
    const pairs = [...ds.hypotheses.plantedContradictions, ...(ds.hypotheses.withinInterviewContradictions ?? [])];
    expect(ds.hypotheses.plantedContradictions.length).toBeGreaterThanOrEqual(4);
    for (const p of pairs) {
      for (const [side, want] of [["supports", "SUPPORTS"], ["contradicts", "CONTRADICTS"]] as const) {
        const [iid, fid] = p[side].split("/");
        const g = ds.gold.get(iid)!;
        const h = g.hypotheses.find((x) => x.id === p.hypothesis)!;
        expect(h.goldLabels[fid], `${p.id} ${side}`).toBe(want);
      }
    }
  });

  it("expected statuses over the full set follow the status rule applied to the gold labels", () => {
    for (const H of ds.hypotheses.hypotheses.map((h) => h.id)) {
      const support = new Set<string>();
      const contra = new Set<string>();
      for (const g of ds.gold.values()) {
        const h = g.hypotheses.find((x) => x.id === H)!;
        const labels = Object.values(h.goldLabels);
        if (labels.includes("SUPPORTS")) support.add(g.interviewId);
        if (labels.includes("CONTRADICTS")) contra.add(g.interviewId);
      }
      expect(computeStatus(support, contra), H).toBe(ds.hypotheses.expectedStatus[H]);
    }
  });
});
