"use client";

import type { Interview } from "@/lib/types";
import { speakerLabels } from "@/lib/transcript";
import { useWorkspace } from "@/store/use-workspace";

/** Lets the user decide which speaker labels are interviewers. Only participant turns count as evidence. */
export function SpeakerRoles({ interview }: { interview: Interview }) {
  const { actions } = useWorkspace();
  const labels = speakerLabels(interview);
  const interviewerSet = new Set(interview.interviewerLabels.map((l) => l.toLowerCase()));
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-ink-muted">Speaker roles:</span>
      {labels.map((label) => {
        const isInterviewer = interviewerSet.has(label.toLowerCase());
        return (
          <button
            key={label}
            type="button"
            onClick={() => {
              const next = isInterviewer
                ? interview.interviewerLabels.filter((l) => l.toLowerCase() !== label.toLowerCase())
                : [...interview.interviewerLabels, label];
              actions.setInterviewerLabels(interview.id, next);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-muted"
            aria-pressed={isInterviewer}
            title="Toggle between interviewer and participant"
          >
            <span className="font-semibold">{label}</span>
            <span className="text-ink-subtle">·</span>
            <span className={isInterviewer ? "text-ink-muted" : "text-emerald-700"}>
              {isInterviewer ? "interviewer" : "participant"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
