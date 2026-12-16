"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { clsx } from "clsx";
import { ExternalLink, HelpCircle, Plus, Target, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, HypothesisStatusBadge, OriginBadge, RelationBadge, StatusBadge, TypeBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout, Card, EmptyState } from "@/components/ui/card";
import { Help, Input, Label, Select, Textarea } from "@/components/ui/field";
import { LoadSampleButton } from "@/components/interviews/interview-list";
import { analyzeHypothesis, type ClassifiedFinding } from "@/lib/hypothesis";
import { RELATION_LABEL, STRENGTH_LABEL } from "@/lib/labels";
import type { Finding, Relation, RelationStrength, VerificationResult } from "@/lib/types";
import { useWorkspace } from "@/store/use-workspace";

function ClassifiedCard({ item, onRemove }: { item: ClassifiedFinding; onRemove?: () => void }) {
  const { finding, classification, verification } = item;
  const span = verification.sourceSpan;
  return (
    <Card className="p-4" data-testid={`classified-${finding.id}`} data-relation={classification.relation}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-ink-subtle">{finding.id}</span>
        <TypeBadge type={finding.type} />
        <RelationBadge relation={classification.relation} strength={classification.strength} />
        <StatusBadge status={verification.status} />
      </div>
      <blockquote className="mt-2 text-[15px] leading-6 text-ink">
        “{span ? span.text : finding.quote}”
      </blockquote>
      <p className="mt-2 text-sm leading-6 text-ink-muted">
        <span className="font-medium text-ink">Why: </span>
        {classification.reasoning}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <Badge tone="neutral">
          {classification.origin === "reference_annotation"
            ? "Prepared manual annotation"
            : classification.origin === "manual"
              ? "Manual classification"
              : "Model-generated classification"}
        </Badge>
        <Link href={`/interviews/${finding.interviewId}?finding=${encodeURIComponent(finding.id)}`} className="inline-flex items-center gap-1 font-medium text-accent-ink hover:underline" data-testid={`source-${finding.id}`}>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden /> View source{span ? ` · turn ${span.turnIndex}` : ""}
        </Link>
        {onRemove ? (
          <button type="button" onClick={onRemove} className="ml-auto inline-flex items-center gap-1 text-ink-muted hover:text-rose-700">
            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove classification
          </button>
        ) : null}
      </div>
    </Card>
  );
}

function Column({
  title,
  description,
  items,
  tone,
  emptyText,
  onRemove,
}: {
  title: string;
  description: string;
  items: ClassifiedFinding[];
  tone: "blue" | "orange" | "neutral";
  emptyText: string;
  onRemove: (item: ClassifiedFinding) => void;
}) {
  const header = {
    blue: "border-blue-200 bg-accent-soft text-accent-ink",
    orange: "border-orange-200 bg-orange-50 text-orange-900",
    neutral: "border-line bg-surface-muted text-ink",
  }[tone];
  return (
    <section className="flex flex-col gap-3" aria-label={title} data-testid={`column-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
      <div className={clsx("rounded-lg border px-4 py-3", header)}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wide">{title}</h3>
          <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-semibold tabular-nums">{items.length}</span>
        </div>
        <p className="mt-0.5 text-xs opacity-80">{description}</p>
      </div>
      {items.length === 0 ? <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-muted">{emptyText}</p> : null}
      {items.map((it) => (
        <ClassifiedCard key={it.finding.id} item={it} onRemove={it.classification.origin === "reference_annotation" ? undefined : () => onRemove(it)} />
      ))}
    </section>
  );
}

function ClassifyForm({ hypothesisId, finding, verification }: { hypothesisId: string; finding: Finding; verification: VerificationResult }) {
  const { actions } = useWorkspace();
  const [relation, setRelation] = useState<Relation>("SUPPORTS");
  const [strength, setStrength] = useState<RelationStrength | "">("");
  const [reasoning, setReasoning] = useState("");
  return (
    <Card className="p-4" data-testid={`unclassified-${finding.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-ink-subtle">{finding.id}</span>
        <TypeBadge type={finding.type} />
        <OriginBadge origin={finding.origin} />
        <StatusBadge status={verification.status} />
      </div>
      <p className="mt-2 text-sm font-medium text-ink">{finding.claim}</p>
      <blockquote className="mt-1 text-sm leading-6 text-ink-muted">“{verification.sourceSpan?.text ?? finding.quote}”</blockquote>
      {verification.status !== "VERIFIED" ? (
        <p className="mt-2 text-xs text-amber-900">This quotation is not verified. You can classify it, but it will be shown as excluded and never counted.</p>
      ) : null}
      <div className="mt-3 grid gap-2 sm:grid-cols-[160px_140px_1fr_auto]">
        <Select value={relation} onChange={(e) => setRelation(e.target.value as Relation)} aria-label="Relationship">
          {(Object.keys(RELATION_LABEL) as Relation[]).map((r) => (
            <option key={r} value={r}>
              {RELATION_LABEL[r]}
            </option>
          ))}
        </Select>
        <Select value={strength} onChange={(e) => setStrength(e.target.value as RelationStrength | "")} aria-label="Strength" disabled={relation === "NOT_RELEVANT"}>
          <option value="">direct</option>
          {(Object.keys(STRENGTH_LABEL) as RelationStrength[]).filter((s) => s !== "direct").map((s) => (
            <option key={s} value={s}>
              {STRENGTH_LABEL[s]}
            </option>
          ))}
        </Select>
        <Input value={reasoning} onChange={(e) => setReasoning(e.target.value)} placeholder="One-sentence reasoning" aria-label="Reasoning" />
        <Button
          onClick={() =>
            actions.setClassification({
              hypothesisId,
              findingId: finding.id,
              relation,
              strength: relation === "NOT_RELEVANT" ? undefined : strength || "direct",
              reasoning: reasoning.trim() || "Classified manually without a stated reason.",
              origin: "manual",
            })
          }
        >
          Save
        </Button>
      </div>
    </Card>
  );
}

export function HypothesisTracker() {
  const ws = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const selected = ws.hypotheses.find((h) => h.id === selectedId) ?? ws.hypotheses[0];

  const analysis = useMemo(
    () =>
      selected
        ? analyzeHypothesis({
            hypothesisId: selected.id,
            findings: ws.findings,
            classifications: ws.classifications,
            verificationById: ws.verificationById,
          })
        : null,
    [selected, ws.findings, ws.classifications, ws.verificationById],
  );

  if (!ws.hydrated) return <div className="h-40 animate-pulse rounded-xl bg-surface-muted" />;

  function addHypothesis() {
    const text = draft.trim();
    if (text.length < 8) {
      setDraftError("Write the assumption as a full sentence (at least 8 characters).");
      return;
    }
    const h = ws.actions.addHypothesis(text);
    setSelectedId(h.id);
    setDraft("");
    setDraftError(null);
  }

  return (
    <>
      <PageHeader
        eyebrow="Hypothesis tracker"
        title="Hypotheses"
        description="State a business assumption in plain language, then read what supports it, what contradicts it, and what does not bear on it. The status follows a visible rule; it is an operational label, not a business conclusion."
      />

      {ws.interviews.length === 0 && ws.hypotheses.length === 0 ? (
        <EmptyState icon={<Target className="h-8 w-8" />} title="No hypotheses yet" description="Load the sample interview to get the prepared assumption about pitch booking, or add your own below." action={<LoadSampleButton />} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-ink">Assumptions</h2>
            <ul className="mt-2 space-y-1">
              {ws.hypotheses.map((h) => {
                const active = selected?.id === h.id;
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(h.id)}
                      aria-pressed={active}
                      data-testid={`hypothesis-${h.id}`}
                      className={clsx("w-full rounded-lg px-3 py-2 text-left text-sm", active ? "bg-ink text-white" : "hover:bg-surface-muted")}
                    >
                      <span className={clsx("font-mono text-xs", active ? "text-white/70" : "text-ink-subtle")}>{h.id}</span>
                      <span className="mt-0.5 block leading-5">{h.statement}</span>
                    </button>
                  </li>
                );
              })}
              {ws.hypotheses.length === 0 ? <li className="text-sm text-ink-muted">None yet.</li> : null}
            </ul>
          </Card>
          <Card className="p-4">
            <Label htmlFor="new-hypothesis">Add an assumption</Label>
            <Textarea id="new-hypothesis" className="mt-1 min-h-[72px]" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. Organisers would pay to avoid chasing players for money." data-testid="hypothesis-input" />
            {draftError ? <p className="mt-1 text-xs text-rose-700">{draftError}</p> : null}
            <Button className="mt-2" onClick={addHypothesis} disabled={!draft.trim()} data-testid="hypothesis-add">
              <Plus className="h-4 w-4" aria-hidden /> Add hypothesis
            </Button>
            <Help>New assumptions start with no classified evidence. Classify verified findings manually below; model-based classification is not configured.</Help>
          </Card>
        </aside>

        <div className="min-w-0 space-y-6">
          {!selected || !analysis ? (
            <EmptyState title="Select or add a hypothesis" description="The analysis for the selected assumption appears here." />
          ) : (
            <>
              <Card className="p-5" data-testid="hypothesis-analysis" data-status={analysis.status}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-ink-subtle">
                      <span className="font-mono">{selected.id}</span>
                      <Badge tone="neutral">{selected.origin === "sample" ? "Sample hypothesis" : "Your hypothesis"}</Badge>
                    </div>
                    <h2 className="mt-1 text-xl font-semibold leading-7 text-ink">“{selected.statement}”</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <HypothesisStatusBadge status={analysis.status} size="lg" />
                    {selected.origin === "user" ? (
                      <Button size="sm" variant="ghost" onClick={() => { ws.actions.removeHypothesis(selected.id); setSelectedId(null); }} aria-label="Remove hypothesis">
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    ) : null}
                  </div>
                </div>

                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                  <div className="rounded-lg border border-blue-200 bg-accent-soft px-3 py-2">
                    <dt className="text-xs text-accent-ink/80">Interviews with supporting evidence</dt>
                    <dd className="text-lg font-semibold tabular-nums text-accent-ink">{analysis.supportingInterviews.length}</dd>
                  </div>
                  <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2">
                    <dt className="text-xs text-orange-900/80">Interviews with contradicting evidence</dt>
                    <dd className="text-lg font-semibold tabular-nums text-orange-900">{analysis.contradictingInterviews.length}</dd>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-muted px-3 py-2">
                    <dt className="text-xs text-ink-muted">Excluded (quotation not verified)</dt>
                    <dd className="text-lg font-semibold tabular-nums text-ink">{analysis.excluded.length}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-sm leading-6 text-ink-muted" data-testid="status-explanation">{analysis.statusExplanation}</p>
                {analysis.supportingInterviews.length === 1 && analysis.contradictingInterviews.length === 1 && analysis.supportingInterviews[0] === analysis.contradictingInterviews[0] ? (
                  <p className="mt-1 text-xs text-ink-subtle">Both counts come from the same interview; the contradiction is internal to one respondent.</p>
                ) : null}

                {selected.interpretation ? (
                  <Callout tone="warning" className="mt-4" title="Interpretation (prepared for the sample; not model output)">
                    {selected.interpretation}
                  </Callout>
                ) : null}

                <details className="mt-4 text-sm text-ink-muted">
                  <summary className="cursor-pointer select-none font-medium text-ink">How the status is computed</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    <li>Only findings whose quotation is <strong>Verified</strong> are counted.</li>
                    <li>Counts are distinct interviews, so several findings from one interview count once.</li>
                    <li><strong>Supported</strong>: at least two interviews support and none contradict.</li>
                    <li><strong>Contradicted</strong>: at least two interviews contradict and none support.</li>
                    <li><strong>Mixed evidence</strong>: at least one supporting and one contradicting verified finding.</li>
                    <li><strong>Insufficient evidence</strong>: everything else.</li>
                  </ul>
                </details>
              </Card>

              <div className="grid gap-4 xl:grid-cols-3">
                <Column title="Supporting evidence" description="Statements that support the assumption." items={analysis.supporting} tone="blue" emptyText="No verified supporting evidence." onRemove={(it) => ws.actions.removeClassification(selected.id, it.finding.id)} />
                <Column title="Contradicting evidence" description="Statements that challenge or qualify it." items={analysis.contradicting} tone="orange" emptyText="No verified contradicting evidence." onRemove={(it) => ws.actions.removeClassification(selected.id, it.finding.id)} />
                <Column title="Not relevant / discounted" description="Findings that do not evaluate this assumption." items={analysis.notRelevant} tone="neutral" emptyText="Nothing classified as not relevant." onRemove={(it) => ws.actions.removeClassification(selected.id, it.finding.id)} />
              </div>

              {analysis.excluded.length > 0 ? (
                <section className="rounded-xl border border-amber-200 bg-amber-50/40 p-5" data-testid="excluded">
                  <h3 className="text-sm font-semibold text-ink">Excluded from counts: quotation not verified ({analysis.excluded.length})</h3>
                  <p className="mt-1 text-sm text-ink-muted">These were classified, but their quotations are in the review queue or unverified, so they do not influence the status.</p>
                  <div className="mt-3 grid gap-3 xl:grid-cols-2">
                    {analysis.excluded.map((it) => (
                      <ClassifiedCard key={it.finding.id} item={it} onRemove={() => ws.actions.removeClassification(selected.id, it.finding.id)} />
                    ))}
                  </div>
                </section>
              ) : null}

              <Card className="p-5" data-testid="next-question">
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-accent" aria-hidden />
                  <h3 className="text-base font-semibold text-ink">Suggested next interview question</h3>
                  {selected.nextQuestion ? <Badge tone="neutral">{selected.nextQuestion.origin === "prepared" ? "Prepared example question" : "Model-generated"}</Badge> : null}
                </div>
                {selected.nextQuestion ? (
                  <>
                    <p className="mt-3 text-lg leading-7 text-ink">“{selected.nextQuestion.question}”</p>
                    <p className="mt-2 text-sm leading-6 text-ink-muted">
                      <span className="font-medium text-ink">Why this question: </span>
                      {selected.nextQuestion.rationale}
                    </p>
                  </>
                ) : (
                  <p className="mt-3 text-sm text-ink-muted">
                    No question has been prepared for this assumption, and model-based question generation is not configured. A good next question asks for a concrete past example rather than for an opinion about the product.
                  </p>
                )}
              </Card>

              {analysis.unclassifiedFindingIds.length > 0 ? (
                <section className="space-y-3">
                  <div>
                    <h3 className="text-base font-semibold text-ink">Unclassified findings ({analysis.unclassifiedFindingIds.length})</h3>
                    <p className="text-sm text-ink-muted">Classify each finding against this assumption. Classifications you enter here are labelled “Manual classification”.</p>
                  </div>
                  {analysis.unclassifiedFindingIds.map((id) => {
                    const f = ws.findings.find((x) => x.id === id)!;
                    return <ClassifyForm key={id} hypothesisId={selected.id} finding={f} verification={ws.verificationById[id]} />;
                  })}
                </section>
              ) : null}
            </>
          )}
        </div>
      </div>
    </>
  );
}
