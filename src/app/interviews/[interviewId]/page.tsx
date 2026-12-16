import { Suspense } from "react";
import { InterviewDetail } from "@/components/interviews/interview-detail";

export default function InterviewPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-surface-muted" />}>
      <InterviewDetail />
    </Suspense>
  );
}
