import type { Metadata } from "next";
import { Suspense } from "react";
import { EvidenceBoard } from "@/components/evidence/evidence-board";

export const metadata: Metadata = { title: "Evidence Board · FounderSignal" };

export default function EvidencePage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-surface-muted" />}>
      <EvidenceBoard />
    </Suspense>
  );
}
