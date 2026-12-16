"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, Bot, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { TranscriptViewer, type Highlight } from "@/components/interviews/transcript-viewer";
import { SpeakerRoles } from "@/components/interviews/speaker-roles";
import { Badge, StatusBadge, TypeBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { Callout, Card, EmptyState } from "@/components/ui/card";
import { participantTurns } from "@/lib/transcript";
import { useWorkspace } from "@/store/use-workspace";
import { useAiStatus } from "@/store/use-ai-status";
import { ExtractionResponseSchema, type Finding } from "@/lib/types";

function parseIntParam(v: string | null): number | undefined {
  if (v === null) return undefined;
  const n = Number(v);
  return Number.isInteger(n) ? n : undefined;
}

export function InterviewDetail() {
  const params = useParams<{ interviewId: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const ws = useWorkspace();
  const ai = useAiStatus();
  const interview = ws.interviewById[params.interviewId];

  const findingId = search.get("finding");
  const turnParam = parseIntParam(search.get("turn"));
  const startParam = parseIntParam(search.get("start"));
  const endParam = parseIntParam(search.get("end"));

  const finding = findingId ? ws.findings.find((f) => f.id === findingId) : undefined;
  const verification = finding ? ws.verificationById[finding.id] : undefined;

  const highlight: Highlight | null = useMemo(() => {
    if (finding && verification?.sourceSpan) {
      const s = verification.sourceSpan;
      return { turnIndex: s.turnIndex, start: s.start, end: s.end };
    }
    if (finding) return { turnIndex: finding.turnIndex };
    if (turnParam !== undefined) {
      return startParam !== undefined && endParam !== undefined
        ? { turnIndex: turnParam, start: startParam, end: endParam }
        : { turnIndex: turnParam };
    }
    return null;
  }, [finding, verification, turnParam, startParam, endParam]);

  const [extracting, setExtracting] = useState(false);
  const [extractMessage, setExtractMessage] = useState<string | null>(null);

  if (!ws.hydrated) return <div className="h-40 animate-pulse rounded-xl bg-surface-muted" />;

  if (!interview) {
    return (
      <EmptyState
        title="Interview not found"
        description={`No interview with id “${params.interviewId}” is loaded in this workspace.`}
        action={<LinkButton href="/interviews">Back to interviews</LinkButton>}
      />
    );
  }

  const own = ws.findings.filter((f) => f.interviewId === interview.id);

  async function runExtraction() {
    setExtracting(true);
    setExtractMessage(null);
    try {
      const res = await fetch("/api/ai/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ interview }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
      const parsed = ExtractionResponseSchema.safeParse(body);
      if (!parsed.success) throw new Error("The server returned findings in an unexpected shape.");
      const inputs: Omit<Finding, "id">[] = parsed.data.findings.map((f) => ({
        interviewId: interview!.id,
        type: f.type,
        claim: f.claim,
        quote: f.quote,
        turnIndex: f.turnIndex,
        origin: "ai",
      }));
      const created = ws.actions.addFindings(inputs);
      setExtractMessage(`Added ${created.length} AI-proposed finding${created.length === 1 ? "" : "s"}. Each has been passed through the local verifier; open the Evidence Board to review.`);
    } catch (e) {
      setExtractMessage(e instanceof Error ? e.message : "Extraction failed.");
    } finally {
      setExtracting(false);
    }
  }

  const banner =
    finding && verification ? (
      <Callout tone="info" className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs">{finding.id}</span>
              <TypeBadge type={finding.type} />
              <StatusBadge status={verification.status} />
            </div>
            <p className="mt-1.5 text-sm text-ink">{finding.claim}</p>
            <p className="mt-1 text-xs text-ink-muted">
              {verification.sourceSpan
                ? `Highlighted: original passage in turn ${verification.sourceSpan.turnIndex}.`
                : `No passage could be located; showing the claimed turn ${finding.turnIndex} instead.`}{" "}
              {verification.explanation}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <LinkButton href="/evidence" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Evidence Board
            </LinkButton>
            <Button size="sm" variant="ghost" onClick={() => router.replace(`/interviews/${interview.id}`)} aria-label="Clear highlight">
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      </Callout>
    ) : highlight ? (
      <Callout tone="info" className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm">
            Showing turn {highlight.turnIndex}
            {highlight.start !== undefined ? " with the passage located by the verifier highlighted." : "."}
          </span>
          <div className="flex items-center gap-2">
            <LinkButton href="/evidence" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Evidence Board
            </LinkButton>
            <Button size="sm" variant="ghost" onClick={() => router.replace(`/interviews/${interview.id}`)} aria-label="Clear highlight">
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      </Callout>
    ) : null;

  return (
    <>
      <div className="mb-4">
        <Link href="/interviews" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden /> All interviews
        </Link>
      </div>
      <PageHeader
        eyebrow={interview.id}
        title={interview.title}
        description={interview.context}
        actions={
          <>
            <LinkButton href={`/evidence?interview=${interview.id}`} size="sm">
              View evidence ({own.length})
            </LinkButton>
            <Button
              size="sm"
              disabled={!ai.configured || extracting}
              onClick={runExtraction}
              title={ai.configured ? "Send participant turns to the configured model" : "Not configured: set ANTHROPIC_API_KEY to enable real extraction"}
            >
              <Bot className="h-4 w-4" aria-hidden /> {extracting ? "Extracting…" : "AI extraction"}
            </Button>
            {interview.source === "upload" ? (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  ws.actions.removeInterview(interview.id);
                  router.push("/interviews");
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden /> Remove
              </Button>
            ) : null}
          </>
        }
      />

      <Card className="mb-6 px-5 py-4">
        <dl className="grid gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-ink-subtle">Source</dt>
            <dd className="mt-0.5">
              <Badge tone={interview.source === "sample" ? "blue" : "neutral"}>{interview.source === "sample" ? "Sample (fictional)" : "Uploaded .txt"}</Badge>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-subtle">Speaker turns</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{interview.turns.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-subtle">Participant turns (evidence)</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{participantTurns(interview).length}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-subtle">Participant</dt>
            <dd className="mt-0.5">{interview.participantDescription ?? "—"}</dd>
          </div>
        </dl>
        <div className="mt-4 border-t border-line pt-3">
          <SpeakerRoles interview={interview} />
        </div>
        {!ai.configured && !ai.loading ? (
          <p className="mt-3 text-xs text-ink-muted">
            AI extraction is disabled: no provider credentials are configured. {ai.message}
          </p>
        ) : null}
        {extractMessage ? <p className="mt-3 text-sm text-ink">{extractMessage}</p> : null}
      </Card>

      <TranscriptViewer interview={interview} highlight={highlight} banner={banner} />
    </>
  );
}
