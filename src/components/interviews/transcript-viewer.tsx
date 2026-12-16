"use client";

import { clsx } from "clsx";
import { useEffect, useRef, type ReactNode } from "react";
import type { Interview } from "@/lib/types";

export interface Highlight {
  turnIndex: number;
  /** Offsets relative to the turn text. Omit to scroll to the turn without marking text. */
  start?: number;
  end?: number;
}

export function TranscriptViewer({
  interview,
  highlight,
  banner,
}: {
  interview: Interview;
  highlight?: Highlight | null;
  banner?: ReactNode;
}) {
  const activeRef = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    if (!highlight) return;
    const el = activeRef.current;
    if (!el) return;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: prefersReduced ? "auto" : "smooth" });
  }, [highlight]);

  if (interview.turns.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-ink-muted">
        This transcript contains no speaker turns. Expected lines like <code className="font-mono">Speaker: text</code>.
      </div>
    );
  }

  return (
    <div>
      {banner}
      <ol className="space-y-3" aria-label="Transcript turns">
        {interview.turns.map((t) => {
          const isActive = highlight?.turnIndex === t.index;
          const hasSpan =
            isActive && highlight?.start !== undefined && highlight?.end !== undefined && highlight.end > highlight.start;
          return (
            <li
              key={t.id}
              id={`turn-${t.index}`}
              ref={isActive ? activeRef : undefined}
              data-testid={`turn-${t.index}`}
              className={clsx(
                "rounded-xl border bg-surface px-5 py-4 shadow-card transition-shadow",
                t.role === "interviewer" ? "border-line" : "border-line",
                isActive && "fs-turn-active",
              )}
            >
              <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-mono font-medium text-ink-subtle">Turn {t.index}</span>
                <span className={clsx("font-semibold", t.role === "interviewer" ? "text-ink-muted" : "text-ink")}>
                  {t.speakerLabel}
                </span>
                <span
                  className={clsx(
                    "rounded border px-1.5 py-px text-[11px] font-medium",
                    t.role === "interviewer"
                      ? "border-line bg-surface-muted text-ink-subtle"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800",
                  )}
                >
                  {t.role === "interviewer" ? "Interviewer · not evidence" : "Participant"}
                </span>
              </div>
              <p
                className={clsx(
                  "whitespace-pre-wrap text-[15px] leading-7",
                  t.role === "interviewer" ? "text-ink-muted" : "text-ink",
                )}
              >
                {hasSpan ? (
                  <>
                    {t.text.slice(0, highlight!.start)}
                    <mark className="fs-highlight" data-testid="source-highlight">
                      {t.text.slice(highlight!.start, highlight!.end)}
                    </mark>
                    {t.text.slice(highlight!.end)}
                  </>
                ) : (
                  t.text
                )}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
