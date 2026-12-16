"use client";

import { useMemo } from "react";
import { clsx } from "clsx";
import { Check, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Callout, Card, Panel } from "@/components/ui/card";
import { buildReferenceFindings, buildSampleInterview } from "@/data/sample";
import { EVALUATION_CASES } from "@/data/evaluation-cases";
import { verifyQuoteInInterview } from "@/lib/verifier";
import { STATUS_LABEL } from "@/lib/labels";

const TARGETS = [
  { metric: "Source integrity", target: "0 unverified quotes displayed as verified", status: "Enforced by construction; checked by unit tests on the sample (see below). Not yet audited on model output." },
  { metric: "Extraction precision", target: "≥ 0.80", status: "Not measured: no model extraction has been run." },
  { metric: "Extraction recall", target: "≥ 0.70", status: "Not measured: no model extraction has been run." },
  { metric: "Contradiction detection", target: "≥ 3 of 4 planted pairs surfaced", status: "Not measured: only one planted pair exists (F1/F2 vs F3/F4) in one synthetic interview." },
  { metric: "Classification accuracy", target: "≥ 0.80 agreement with manual labels", status: "Not measured: classifications shown are the manual labels themselves." },
  { metric: "Interpretation auditing", target: "Report misread verified quotes", status: "Not started: requires model-generated claims to audit." },
  { metric: "Usability (RQ3)", target: "Plain summary vs. hypothesis view, reported descriptively", status: "Not started: no feedback sessions have taken place." },
];

export function EvaluationView() {
  const { rows, passed } = useMemo(() => {
    const iv = buildSampleInterview();
    const rows = EVALUATION_CASES.map((c) => {
      const r = verifyQuoteInInterview(iv, c.quote, c.turnIndex);
      const warnOk = (c.expectWarnings ?? []).every((w) => r.warnings.some((x) => x.code === w));
      const turnOk = c.expectTurn === undefined || r.matchedTurnIndex === c.expectTurn;
      return { c, r, pass: r.status === c.expected && warnOk && turnOk };
    });
    return { rows, passed: rows.filter((x) => x.pass).length };
  }, []);

  const refs = useMemo(() => {
    const iv = buildSampleInterview();
    return buildReferenceFindings().map((f) => ({ f, r: verifyQuoteInInterview(iv, f.quote, f.turnIndex) }));
  }, []);

  const tally = rows.reduce(
    (acc, x) => {
      acc[x.r.status]++;
      return acc;
    },
    { VERIFIED: 0, REVIEW: 0, UNVERIFIED: 0 } as Record<"VERIFIED" | "REVIEW" | "UNVERIFIED", number>,
  );

  return (
    <>
      <PageHeader
        eyebrow="Research"
        title="Evaluation"
        description="What has actually been tested, how, and with what result. Everything on this page is computed live by the verifier against the fictional sample interview when the page renders."
      />

      <div className="space-y-6">
        <Callout tone="warning" title="Historical preliminary result (from the proposal, October 2026)">
          The proposal reported a small Python quote-checking experiment on nine hand-written candidate quotations: 3 verified, 4 flagged for
          review, 2 unverified, with three meaning-changing edits scoring 0.93–0.99 on character similarity. That code and those inputs are{" "}
          <strong>not in this repository</strong>, so they cannot be re-run here. The cases below are newly constructed for the TypeScript
          verifier; they cover the same categories but are not the same test set. Neither experiment measures a language model: both check
          the verifier on hand-written candidates.
        </Callout>

        <Panel
          title={`Verifier test cases: ${passed} of ${rows.length} pass`}
          description="Each row sends a candidate quotation through verifyQuoteInInterview() and compares the actual output with the expected status, required warnings and source turn. The same list is asserted by the unit tests (npm test)."
        >
          <div className="mb-3 flex flex-wrap gap-2 text-sm text-ink-muted">
            <span>Actual outcomes:</span>
            <span className="font-medium text-emerald-800">{tally.VERIFIED} verified</span>
            <span className="font-medium text-amber-800">{tally.REVIEW} review</span>
            <span className="font-medium text-rose-800">{tally.UNVERIFIED} unverified</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-subtle">
                  <th className="py-2 pr-3 font-semibold">Case</th>
                  <th className="py-2 pr-3 font-semibold">Candidate (turn)</th>
                  <th className="py-2 pr-3 font-semibold">Expected</th>
                  <th className="py-2 pr-3 font-semibold">Actual</th>
                  <th className="py-2 pr-3 font-semibold">Sim.</th>
                  <th className="py-2 pr-3 font-semibold">Warnings</th>
                  <th className="py-2 font-semibold">Pass</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ c, r, pass }) => (
                  <tr key={c.id} className="border-b border-line align-top" data-testid={`eval-${c.id}`} data-pass={pass}>
                    <td className="py-2 pr-3">
                      <div className="font-mono text-xs text-ink-subtle">{c.id}</div>
                      <div className="font-medium text-ink">{c.category}</div>
                      <div className="text-xs text-ink-muted">{c.description}</div>
                    </td>
                    <td className="py-2 pr-3 text-ink">
                      “{c.quote.trim() || "∅"}” <span className="text-xs text-ink-subtle">(turn {c.turnIndex})</span>
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">{STATUS_LABEL[c.expected]}</td>
                    <td className="py-2 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{r.similarityScore.toFixed(2)}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-ink-muted">{r.warnings.map((w) => w.code).join(", ") || "—"}</td>
                    <td className="py-2">
                      <span className={clsx("inline-flex items-center gap-1 text-xs font-semibold", pass ? "text-emerald-700" : "text-rose-700")}>
                        {pass ? <Check className="h-4 w-4" aria-hidden /> : <X className="h-4 w-4" aria-hidden />}
                        {pass ? "pass" : "fail"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Reference annotations through the verifier" description="The seven hand-annotated findings for the sample interview. Expected: all verified (F5–F7 via apostrophe normalisation).">
          <ul className="grid gap-2 sm:grid-cols-2">
            {refs.map(({ f, r }) => (
              <li key={f.id} className="flex items-start justify-between gap-3 rounded-lg border border-line px-3 py-2 text-sm">
                <div>
                  <span className="font-mono text-xs text-ink-subtle">{f.id}</span> <span className="text-ink">“{f.quote}”</span>
                  <div className="text-xs text-ink-muted">
                    turn {f.turnIndex} · {r.matchKind} match
                  </div>
                </div>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Pre-stated evaluation targets" description="Targets were written in the proposal before the system existed. None of the model-dependent targets has been measured; a single synthetic interview cannot establish them.">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-subtle">
                <th className="py-2 pr-3 font-semibold">Metric</th>
                <th className="py-2 pr-3 font-semibold">Target</th>
                <th className="py-2 font-semibold">Status now</th>
              </tr>
            </thead>
            <tbody>
              {TARGETS.map((t) => (
                <tr key={t.metric} className="border-b border-line align-top">
                  <td className="py-2 pr-3 font-medium text-ink">{t.metric}</td>
                  <td className="py-2 pr-3 text-ink">{t.target}</td>
                  <td className="py-2 text-ink-muted">{t.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <h3 className="text-base font-semibold text-ink">Known limitations</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-ink-muted">
              <li>One fictional interview, written by the author. Dialogue is cleaner than real speech, contradictions are planted, and wording may resemble the extraction categories.</li>
              <li>Findings and classifications are manual annotations, not model output. No LLM has been run against this transcript.</li>
              <li>Verification checks provenance only. A correctly quoted passage can still be misinterpreted; the claim is evaluated separately.</li>
              <li>Character similarity plus number/negation checks catch the planted edits here; subtler meaning changes (tense, hedges, pronouns) are not detected.</li>
              <li>The status rule needs at least two interviews to say Supported or Contradicted; with one interview the only reachable states are Mixed and Insufficient.</li>
            </ul>
          </Card>
          <Card className="p-5">
            <h3 className="text-base font-semibold text-ink">Proposed next evaluation</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-ink-muted">
              <li>Write 6–8 fictional transcripts with at least four planted contradiction pairs and a second blind labelling pass.</li>
              <li>Run model extraction with credentials configured; report the pre-verifier alteration rate and precision/recall against the labels.</li>
              <li>Hand-audit every displayed finding for misinterpretation of a correctly quoted passage.</li>
              <li>Feedback sessions (conditional on IRB determination) comparing a plain summary with the hypothesis view, recording the participant’s stated next question.</li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
