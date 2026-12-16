"use client";

import Link from "next/link";
import { ArrowRight, FileText, Sparkles } from "lucide-react";
import { Card, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/store/use-workspace";
import { participantTurns } from "@/lib/transcript";

export function LoadSampleButton({ size = "md" }: { size?: "sm" | "md" }) {
  const { actions, sampleLoaded } = useWorkspace();
  return (
    <Button variant="primary" size={size} onClick={() => actions.loadSample()} data-testid="load-sample">
      <Sparkles className="h-4 w-4" aria-hidden />
      {sampleLoaded ? "Reload sample interview" : "Load sample interview"}
    </Button>
  );
}

export function InterviewList() {
  const { interviews, findings, verificationById, hydrated } = useWorkspace();

  if (!hydrated) return <div className="h-24 animate-pulse rounded-xl bg-surface-muted" />;

  if (interviews.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="h-8 w-8" />}
        title="No interviews yet"
        description="Load the fictional sample interview to walk through the demonstration, or import a .txt transcript below."
        action={<LoadSampleButton />}
      />
    );
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {interviews.map((iv) => {
        const own = findings.filter((f) => f.interviewId === iv.id);
        const verified = own.filter((f) => verificationById[f.id]?.status === "VERIFIED").length;
        return (
          <li key={iv.id}>
            <Card className="flex h-full flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-xs text-ink-subtle">{iv.id}</div>
                  <h3 className="mt-0.5 text-base font-semibold text-ink">{iv.title}</h3>
                </div>
                <Badge tone={iv.source === "sample" ? "blue" : "neutral"}>{iv.source === "sample" ? "Sample (fictional)" : "Uploaded"}</Badge>
              </div>
              <p className="mt-2 line-clamp-3 text-sm leading-6 text-ink-muted">{iv.context || "No context provided."}</p>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-ink-subtle">Turns</dt>
                  <dd className="font-medium tabular-nums">{iv.turns.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">Participant turns</dt>
                  <dd className="font-medium tabular-nums">{participantTurns(iv).length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">Findings</dt>
                  <dd className="font-medium tabular-nums">
                    {own.length} <span className="text-ink-subtle">({verified} verified)</span>
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex-1" />
              <Link
                href={`/interviews/${iv.id}`}
                className="inline-flex items-center gap-1 text-sm font-medium text-accent-ink hover:underline"
                data-testid={`open-${iv.id}`}
              >
                Open transcript <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
