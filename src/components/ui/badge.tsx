import { clsx } from "clsx";
import { CheckCircle2, AlertTriangle, XCircle, Bot, PenLine, BookMarked } from "lucide-react";
import type { ReactNode } from "react";
import type {
  FindingOrigin,
  FindingType,
  HypothesisStatus,
  Relation,
  RelationStrength,
  VerificationStatus,
} from "@/lib/types";
import {
  FINDING_TYPE_LABEL,
  HYPOTHESIS_STATUS_LABEL,
  ORIGIN_LABEL,
  RELATION_LABEL,
  STATUS_LABEL,
  STRENGTH_LABEL,
} from "@/lib/labels";

export type Tone = "neutral" | "green" | "amber" | "red" | "blue" | "orange" | "violet" | "sky" | "ink";

const TONE: Record<Tone, string> = {
  neutral: "bg-surface-muted text-ink-muted border-line",
  ink: "bg-ink text-white border-ink",
  green: "bg-emerald-50 text-emerald-800 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-rose-50 text-rose-800 border-rose-200",
  blue: "bg-accent-soft text-accent-ink border-blue-200",
  orange: "bg-orange-50 text-orange-800 border-orange-200",
  violet: "bg-violet-50 text-violet-800 border-violet-200",
  sky: "bg-sky-50 text-sky-800 border-sky-200",
};

export function Badge({
  tone = "neutral",
  children,
  className,
  title,
  dashed,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  title?: string;
  dashed?: boolean;
}) {
  return (
    <span
      title={title}
      className={clsx(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-5 whitespace-nowrap",
        TONE[tone],
        dashed && "border-dashed",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, size = "md" }: { status: VerificationStatus; size?: "md" | "lg" }) {
  const tone: Tone = status === "VERIFIED" ? "green" : status === "REVIEW" ? "amber" : "red";
  const Icon = status === "VERIFIED" ? CheckCircle2 : status === "REVIEW" ? AlertTriangle : XCircle;
  return (
    <Badge tone={tone} className={clsx(size === "lg" && "px-2.5 py-1 text-sm")} title={`Verification status: ${STATUS_LABEL[status]}`}>
      <Icon className={size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5"} aria-hidden />
      {STATUS_LABEL[status]}
    </Badge>
  );
}

const TYPE_TONE: Record<FindingType, Tone> = {
  problem: "ink",
  workaround: "sky",
  past_behavior: "violet",
  discount: "neutral",
};

export function TypeBadge({ type }: { type: FindingType }) {
  return (
    <Badge tone={TYPE_TONE[type]} dashed={type === "discount"} title={`Finding type: ${FINDING_TYPE_LABEL[type]}`}>
      {FINDING_TYPE_LABEL[type]}
    </Badge>
  );
}

export function RelationBadge({ relation, strength }: { relation: Relation; strength?: RelationStrength }) {
  const tone: Tone = relation === "SUPPORTS" ? "blue" : relation === "CONTRADICTS" ? "orange" : "neutral";
  return (
    <Badge tone={tone} title="Relationship to the hypothesis">
      {RELATION_LABEL[relation]}
      {strength && strength !== "direct" ? <span className="font-normal opacity-80">({STRENGTH_LABEL[strength]})</span> : null}
    </Badge>
  );
}

export function OriginBadge({ origin }: { origin: FindingOrigin }) {
  const Icon = origin === "ai" ? Bot : origin === "manual" ? PenLine : BookMarked;
  return (
    <Badge tone="neutral" title="Where this finding came from">
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {ORIGIN_LABEL[origin]}
    </Badge>
  );
}

export function HypothesisStatusBadge({ status, size = "md" }: { status: HypothesisStatus; size?: "md" | "lg" }) {
  const tone: Tone =
    status === "SUPPORTED" ? "blue" : status === "CONTRADICTED" ? "orange" : status === "MIXED" ? "amber" : "neutral";
  return (
    <Badge tone={tone} className={clsx(size === "lg" && "px-3 py-1 text-sm")}>
      {HYPOTHESIS_STATUS_LABEL[status]}
    </Badge>
  );
}
