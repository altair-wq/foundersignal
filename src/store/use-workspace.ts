"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Interview, VerificationResult } from "@/lib/types";
import { verifyQuoteInInterview } from "@/lib/verifier";
import { actions, getServerSnapshot, getSnapshot, subscribe, type WorkspaceSnapshot } from "./workspace-store";

export interface Workspace extends WorkspaceSnapshot {
  /** Verification result for every finding, computed by the real verifier. */
  verificationById: Record<string, VerificationResult>;
  interviewById: Record<string, Interview>;
  sampleLoaded: boolean;
  actions: typeof actions;
}

export function useWorkspace(): Workspace {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const interviewById = useMemo(
    () => Object.fromEntries(snap.interviews.map((i) => [i.id, i])) as Record<string, Interview>,
    [snap.interviews],
  );

  const verificationById = useMemo(() => {
    const out: Record<string, VerificationResult> = {};
    for (const f of snap.findings) {
      const interview = interviewById[f.interviewId];
      out[f.id] = interview
        ? verifyQuoteInInterview(interview, f.quote, f.turnIndex)
        : {
            status: "UNVERIFIED",
            matchedTurnIndex: null,
            sourceSpan: null,
            similarityScore: 0,
            matchKind: "none",
            warnings: [{ code: "INVALID_TURN", message: "The interview this finding refers to is not loaded." }],
            explanation: "The referenced interview is not in the workspace.",
          };
    }
    return out;
  }, [snap.findings, interviewById]);

  return {
    ...snap,
    interviewById,
    verificationById,
    sampleLoaded: snap.interviews.some((i) => i.source === "sample"),
    actions,
  };
}
