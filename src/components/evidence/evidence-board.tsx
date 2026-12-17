"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { clsx } from "clsx";
import { FlaskConical, Inbox, ListFilter } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Callout, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { FindingCard } from "./finding-card";
import { VerifyPanel } from "./verify-panel";
import { LoadSampleButton } from "@/components/interviews/interview-list";
import { useWorkspace } from "@/store/use-workspace";
import { useAiStatus } from "@/store/use-ai-status";
import type { FindingType, VerificationStatus } from "@/lib/types";
import { FINDING_TYPE_LABEL, STATUS_DESCRIPTION, STATUS_LABEL } from "@/lib/labels";

type StatusFilter = "ALL" | VerificationStatus;

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "ALL", label: "All findings" },
  { key: "VERIFIED", label: "Verified" },
  { key: "REVIEW", label: "Needs review" },
  { key: "UNVERIFIED", label: "Unverified" },
];

export function EvidenceBoard() {
  const ws = useWorkspace();
  const ai = useAiStatus();
  const search = useSearchParams();
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [type, setType] = useState<FindingType | "ALL">("ALL");
  const [interviewId, setInterviewId] = useState<string>(search.get("interview") ?? "ALL");
  const [showVerifier, setShowVerifier] = useState(search.get("verify") === "1");

  const scoped = useMemo(
    () => ws.findings.filter((f) => interviewId === "ALL" || f.interviewId === interviewId),
    [ws.findings, interviewId],
  );
  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { ALL: scoped.length, VERIFIED: 0, REVIEW: 0, UNVERIFIED: 0 };
    for (const f of scoped) c[ws.verificationById[f.id].status]++;
    return c;
  }, [scoped, ws.verificationById]);

  const visible = scoped.filter(
    (f) => (status === "ALL" || ws.verificationById[f.id].status === status) && (type === "ALL" || f.type === type),
  );
  const reviewQueue = scoped.filter((f) => ws.verificationById[f.id].status !== "VERIFIED");

  if (!ws.hydrated) return <div className="h-40 animate-pulse rounded-xl bg-surface-muted" />;

  return (
    <>
      <PageHeader
        eyebrow="Evidence board"
        title="Evidence Board"
        description="Each card separates what the customer said (the original passage), what the system inferred (the claim), and whether the quotation is verified. Only verified quotations can count toward a hypothesis."
        actions={
          <Button variant={showVerifier ? "primary" : "secondary"} onClick={() => setShowVerifier((v) => !v)} data-testid="toggle-verifier" disabled={ws.interviews.length === 0}>
            <FlaskConical className="h-4 w-4" aria-hidden /> {showVerifier ? "Hide quote verifier" : "Verify a quotation"}
          </Button>
        }
      />

      {ws.interviews.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-8 w-8" />}
          title="No evidence yet"
          description="Load the sample interview to see seven prepared reference findings pass through the verifier."
          action={<LoadSampleButton />}
        />
      ) : (
        <div className="space-y-6">
          {!ai.configured ? (
            <Callout tone="info" title="Prepared demo mode">
              {ai.message} Findings labelled “Reference annotation” were generated with an AI model while the app was being built and are loaded from a data file; no model runs inside the app to produce them.
            </Callout>
          ) : null}

          {showVerifier ? <VerifyPanel defaultInterviewId={interviewId === "ALL" ? undefined : interviewId} /> : null}

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
            <ListFilter className="h-4 w-4 text-ink-subtle" aria-hidden />
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatus(f.key)}
                aria-pressed={status === f.key}
                data-testid={`filter-${f.key}`}
                title={f.key === "ALL" ? undefined : STATUS_DESCRIPTION[f.key]}
                className={clsx(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium",
                  status === f.key ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink-muted hover:bg-surface-muted",
                )}
              >
                {f.label}
                <span className={clsx("rounded-full px-1.5 text-xs tabular-nums", status === f.key ? "bg-white/20" : "bg-surface-muted")}>{counts[f.key]}</span>
              </button>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <Select value={type} onChange={(e) => setType(e.target.value as FindingType | "ALL")} aria-label="Filter by finding type" className="h-8 w-44 text-[13px]">
                <option value="ALL">All types</option>
                {(Object.keys(FINDING_TYPE_LABEL) as FindingType[]).map((t) => (
                  <option key={t} value={t}>
                    {FINDING_TYPE_LABEL[t]}
                  </option>
                ))}
              </Select>
              {ws.interviews.length > 1 ? (
                <Select value={interviewId} onChange={(e) => setInterviewId(e.target.value)} aria-label="Filter by interview" className="h-8 w-56 text-[13px]">
                  <option value="ALL">All interviews</option>
                  {ws.interviews.map((iv) => (
                    <option key={iv.id} value={iv.id}>
                      {iv.id} · {iv.title}
                    </option>
                  ))}
                </Select>
              ) : null}
            </div>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title={scoped.length === 0 ? "No findings for this interview" : `No ${status === "ALL" ? "" : STATUS_LABEL[status].toLowerCase() + " "}findings match`}
              description={
                scoped.length === 0
                  ? "Use the quote verifier to add manually checked findings, or enable AI extraction."
                  : "Try a different status or type filter."
              }
            />
          ) : (
            <ul className="grid gap-4 xl:grid-cols-2" data-testid="finding-grid">
              {visible.map((f) => (
                <li key={f.id}>
                  <FindingCard
                    finding={f}
                    verification={ws.verificationById[f.id]}
                    interview={ws.interviewById[f.interviewId]}
                    onRemove={f.origin === "reference_annotation" ? undefined : () => ws.actions.removeFinding(f.id)}
                  />
                </li>
              ))}
            </ul>
          )}

          <section className="rounded-xl border border-amber-200 bg-amber-50/40 p-5" aria-labelledby="review-queue-title" data-testid="review-queue">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="review-queue-title" className="text-base font-semibold text-ink">
                Review queue <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs tabular-nums text-amber-900">{reviewQueue.length}</span>
              </h2>
              <p className="text-sm text-ink-muted">Findings that are not verified. They never count as evidence in the Hypothesis Tracker.</p>
            </div>
            {reviewQueue.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">
                Nothing needs review. Every finding on the board was located verbatim (or with trivial normalisation) in the claimed
                participant turn. Use “Verify a quotation” and “Add” to see how an approximate or fabricated quote lands here.
              </p>
            ) : (
              <ul className="mt-4 grid gap-4 xl:grid-cols-2">
                {reviewQueue.map((f) => (
                  <li key={f.id}>
                    <FindingCard
                      finding={f}
                      verification={ws.verificationById[f.id]}
                      interview={ws.interviewById[f.interviewId]}
                      onRemove={f.origin === "reference_annotation" ? undefined : () => ws.actions.removeFinding(f.id)}
                      compact
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
