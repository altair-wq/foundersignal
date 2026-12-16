"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ExternalLink, Quote, Trash2 } from "lucide-react";
import type { Finding, Interview, VerificationResult } from "@/lib/types";
import { OriginBadge, StatusBadge, TypeBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

export function WarningList({ warnings }: { warnings: VerificationResult["warnings"] }) {
  if (warnings.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1">
      {warnings.map((w, i) => (
        <li
          key={i}
          className={clsx(
            "rounded-md border px-2.5 py-1.5 text-xs leading-5",
            w.code.startsWith("MEANING_RISK")
              ? "border-rose-200 bg-rose-50 text-rose-900"
              : w.code === "NORMALIZED_MATCH"
                ? "border-line bg-surface-muted text-ink-muted"
                : "border-amber-200 bg-amber-50 text-amber-900",
          )}
        >
          <span className="font-mono font-semibold">{w.code}</span> · {w.message}
        </li>
      ))}
    </ul>
  );
}

export function sourceHref(finding: Finding, verification: VerificationResult): string {
  if (verification.sourceSpan) return `/interviews/${finding.interviewId}?finding=${encodeURIComponent(finding.id)}`;
  return `/interviews/${finding.interviewId}?finding=${encodeURIComponent(finding.id)}`;
}

export function FindingCard({
  finding,
  verification,
  interview,
  onRemove,
  footer,
  compact = false,
}: {
  finding: Finding;
  verification: VerificationResult;
  interview?: Interview;
  onRemove?: () => void;
  footer?: ReactNode;
  compact?: boolean;
}) {
  const span = verification.sourceSpan;
  const speaker = span ? interview?.turns.find((t) => t.index === span.turnIndex)?.speakerLabel : undefined;
  const showCandidateSeparately = !span || verification.matchKind === "approximate" || verification.matchKind === "normalized";

  return (
    <Card className="flex flex-col p-5" data-testid={`finding-${finding.id}`} data-status={verification.status}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-ink-subtle">{finding.id}</span>
        <TypeBadge type={finding.type} />
        <OriginBadge origin={finding.origin} />
        {interview ? <span className="ml-auto truncate text-xs text-ink-subtle">{interview.title}</span> : null}
      </div>

      <div className="mt-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">What the system inferred</div>
        <p className="mt-1 text-[15px] font-medium leading-6 text-ink">{finding.claim}</p>
        {finding.note ? <p className="mt-1 text-xs italic text-ink-muted">Annotator note: {finding.note}</p> : null}
      </div>

      <div className="mt-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          {span ? "What the customer said (original passage)" : "Candidate quotation (not located)"}
        </div>
        {span ? (
          <blockquote className="mt-1 flex gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2 text-[15px] leading-6 text-ink">
            <Quote className="mt-1 h-4 w-4 shrink-0 text-ink-subtle" aria-hidden />
            <span>
              “{span.text}”
              <span className="ml-2 text-xs text-ink-subtle">
                — {speaker ?? "participant"}, turn {span.turnIndex}
              </span>
            </span>
          </blockquote>
        ) : null}
        {showCandidateSeparately ? (
          <p className={clsx("mt-1.5 text-sm leading-6", span ? "text-ink-muted" : "text-ink")}>
            <span className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
              {span ? "Candidate as proposed: " : ""}
            </span>
            <span className={span ? "" : "rounded-lg border border-dashed border-rose-300 bg-rose-50/40 px-2 py-1"}>“{finding.quote}”</span>
            <span className="ml-2 text-xs text-ink-subtle">attributed to turn {finding.turnIndex}</span>
          </p>
        ) : null}
      </div>

      <div className="mt-3 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={verification.status} />
          {verification.matchKind !== "none" ? (
            <span className="text-xs text-ink-subtle">
              {verification.matchKind} match · similarity {verification.similarityScore.toFixed(2)}
            </span>
          ) : null}
        </div>
        <p className="mt-1.5 text-sm leading-6 text-ink-muted">{verification.explanation}</p>
        {!compact ? <WarningList warnings={verification.warnings} /> : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link
          href={sourceHref(finding, verification)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink hover:bg-surface-muted"
          data-testid={`view-source-${finding.id}`}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          {span ? `View source · turn ${span.turnIndex}` : `Open claimed turn ${finding.turnIndex}`}
        </Link>
        {footer}
        {onRemove ? (
          <Button size="sm" variant="ghost" className="ml-auto" onClick={onRemove} aria-label={`Remove ${finding.id}`}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
