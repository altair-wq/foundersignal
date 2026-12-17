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
import { runBenchmark, type Bench } from "@/lib/eval/benchmark";
import benchmarkJson from "../../../data/evaluation/verifier-benchmark.json";
import hypothesesJson from "../../../data/evaluation/hypotheses.json";

const BENCH = benchmarkJson as Bench;
const DATASET = {
  interviews: hypothesesJson.split.dev.length + hypothesesJson.split.held_out.length,
  dev: hypothesesJson.split.dev.length,
  heldOut: hypothesesJson.split.held_out.length,
  hypotheses: hypothesesJson.hypotheses.length,
  pairs: hypothesesJson.plantedContradictions.length,
};

const TARGETS = [
  { metric: "Source integrity", target: "0 unverified quotes displayed as verified", status: "Enforced by construction; checked by the 17 sample cases and the 29-case benchmark below (0 false acceptances). The misquote rate of model output is reported by npm run eval." },
  { metric: "Extraction precision", target: "≥ 0.80 (same type, span coverage ≥ 0.5)", status: `Measured by npm run eval against the ${DATASET.interviews}-interview labelled set; see results/eval/<run>/report.md.` },
  { metric: "Extraction recall", target: "≥ 0.70", status: "Measured by npm run eval; reported with the span-only variant so mistyped findings are visible." },
  { metric: "Contradiction detection", target: `≥ 75% of planted pairs surfaced (6 of the ${DATASET.pairs} in the full set)`, status: `${DATASET.pairs} cross-interview pairs are planted across the set; a pair counts when both findings are extracted and labelled as gold says.` },
  { metric: "Classification accuracy", target: "≥ 0.80 agreement with the audited labels", status: "Measured by npm run eval on VERIFIED findings only; the accuracy on the gold-relevant subset is reported alongside because most pairs are not relevant." },
  { metric: "Interpretation auditing", target: "Report misread verified quotes", status: "Hand audit of every displayed finding after a model run; the scorer lists the candidates." },
  { metric: "Usability (RQ3)", target: "Plain summary vs. hypothesis view, reported descriptively", status: "Conditional on the IRB determination; not started." },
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

  const bench = useMemo(() => runBenchmark(BENCH), []);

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
        <Callout tone="warning" title="What this page measures">
          Everything here checks the <strong>verifier</strong> on hand-written candidate quotations; nothing on this page measures a language
          model. The proposal (October 2026) reported a nine-case Python experiment (3 verified, 4 review, 2 unverified, meaning-changing edits
          scoring 0.93–0.99 on similarity); the first panel holds 17 cases constructed for this implementation on the sample interview, and the
          second a 29-case benchmark written on 16 December 2026 that was also run against an independent Python verifier. Model numbers come from{" "}
          <code className="font-mono text-xs">npm run eval</code> against the {DATASET.interviews}-interview labelled set ({DATASET.dev} development,{" "}
          {DATASET.heldOut} held out, {DATASET.hypotheses} hypotheses, {DATASET.pairs} planted contradiction pairs) in <code className="font-mono text-xs">data/evaluation/</code>.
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

        <Panel
          title={`Constructed benchmark (Evaluation A): ${bench.passed} of ${bench.rows.length} pass · ${bench.falseAcceptances} false acceptances · ${bench.falseRejections} false rejections`}
          description="Twelve categories: authentic and reformatted quotes, interviewer speech, wrong or missing turn indices, changed numbers and decimals, added and removed negations, fabrications and paraphrases, ellipses, stitched turns, accented speaker labels, ambiguous sources, and one documented limitation. Expected outcomes were written before the verifier was run on them; 'located' accepts verified-or-review for a mis-attributed quote, 'not verified' accepts review-or-unverified. Asserted by npm test (verifier-benchmark.test.ts)."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-subtle">
                  <th className="py-2 pr-3 font-semibold">Case</th>
                  <th className="py-2 pr-3 font-semibold">Candidate (turn)</th>
                  <th className="py-2 pr-3 font-semibold">Expected</th>
                  <th className="py-2 pr-3 font-semibold">Actual</th>
                  <th className="py-2 pr-3 font-semibold">Sim.</th>
                  <th className="py-2 pr-3 font-semibold">Flags</th>
                  <th className="py-2 font-semibold">Pass</th>
                </tr>
              </thead>
              <tbody>
                {bench.rows.map(({ c, r, flags, pass }) => (
                  <tr key={c.id} className="border-b border-line align-top" data-testid={`bench-${c.id}`} data-pass={pass}>
                    <td className="py-2 pr-3">
                      <div className="font-mono text-xs text-ink-subtle">{c.id} · {c.transcript}</div>
                      <div className="font-medium text-ink">{c.category}</div>
                      {c.note ? <div className="text-xs text-ink-muted">{c.note}</div> : null}
                    </td>
                    <td className="py-2 pr-3 text-ink">
                      “{c.candidate}” <span className="text-xs text-ink-subtle">(turn {c.statedTurn})</span>
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {c.expectedStatus.replace("_", " ")}
                      {c.expectedFlags.length ? <div className="font-mono text-xs text-ink-subtle">+{c.expectedFlags.join(", ")}</div> : null}
                    </td>
                    <td className="py-2 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{r.similarityScore.toFixed(2)}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-ink-muted">{flags.join(", ") || "—"}</td>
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

        <Panel title="Reference annotations through the verifier" description="The seven prepared reference findings for the sample interview. Expected: all verified (F5–F7 via apostrophe normalisation).">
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

        <Panel title="Pre-stated evaluation targets" description="Targets were written in the proposal before the system existed and are kept verbatim; the contradiction target was re-expressed as a ratio when the set grew from 4 to 7 planted pairs. Model-dependent numbers live in results/eval/, produced by npm run eval, never on this page.">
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
              <li>Fictional interviews, one written by the author and seven drafted with an AI assistant from the author’s customer-discovery work. Dialogue is cleaner than real speech even with the fillers and tangents written in, contradictions are planted, and wording may resemble the extraction categories.</li>
              <li>The findings and classifications shown in this demo are manual annotations, not model output. Model output is produced and scored only by npm run eval, and its labels were AI-drafted before the author’s audit.</li>
              <li>Verification checks provenance only. A correctly quoted passage can still be misinterpreted; the claim is evaluated separately.</li>
              <li>Character similarity plus number/negation checks catch the planted edits here; subtler meaning changes (tense, hedges, pronouns) are not detected.</li>
              <li>The status rule needs at least two interviews to say Supported or Contradicted; with one interview the only reachable states are Mixed and Insufficient.</li>
            </ul>
          </Card>
          <Card className="p-5">
            <h3 className="text-base font-semibold text-ink">Proposed next evaluation</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-ink-muted">
              <li>Audit the drafted labels (a second blind pass with an agreement rate where time allows); report the change count.</li>
              <li>Run npm run eval on the development half, revise the prompt once, then run the held-out half once; report the pre-verifier misquote rate, precision/recall, classification accuracy and the error buckets, before and after.</li>
              <li>Hand-audit every displayed finding for misinterpretation of a correctly quoted passage.</li>
              <li>Feedback sessions (conditional on IRB determination) comparing a plain summary with the hypothesis view, recording the participant’s stated next question.</li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
