import { z } from "zod";
import {
  ClassificationSchema,
  FindingSchema,
  HypothesisSchema,
  InterviewSchema,
  type Classification,
  type Finding,
  type Hypothesis,
  type Interview,
} from "@/lib/types";
import { buildInterview, withInterviewerLabels } from "@/lib/transcript";
import {
  buildReferenceClassifications,
  buildReferenceFindings,
  buildSampleHypothesis,
  buildSampleInterview,
} from "@/data/sample";

/**
 * A tiny external store (consumed through React's useSyncExternalStore).
 * State lives in memory and is mirrored to localStorage so the demo survives
 * a page reload. The server snapshot is always the empty, un-hydrated state,
 * which keeps server and client markup identical during hydration.
 */

export const STORAGE_KEY = "foundersignal.workspace.v1";

export const WorkspaceStateSchema = z.object({
  interviews: z.array(InterviewSchema),
  findings: z.array(FindingSchema),
  hypotheses: z.array(HypothesisSchema),
  classifications: z.array(ClassificationSchema),
});
export type WorkspaceState = z.infer<typeof WorkspaceStateSchema>;

export interface WorkspaceSnapshot extends WorkspaceState {
  hydrated: boolean;
}

const EMPTY: WorkspaceState = { interviews: [], findings: [], hypotheses: [], classifications: [] };
const SERVER_SNAPSHOT: WorkspaceSnapshot = { ...EMPTY, hydrated: false };

let snapshot: WorkspaceSnapshot | null = null;
const listeners = new Set<() => void>();

function readStorage(): WorkspaceState {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = WorkspaceStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY;
  } catch {
    return EMPTY;
  }
}

function writeStorage(state: WorkspaceState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage may be unavailable (private mode, quota). The in-memory state still works.
  }
}

export function getSnapshot(): WorkspaceSnapshot {
  if (!snapshot) snapshot = { ...readStorage(), hydrated: true };
  return snapshot;
}

export function getServerSnapshot(): WorkspaceSnapshot {
  return SERVER_SNAPSHOT;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function update(fn: (s: WorkspaceState) => WorkspaceState) {
  const next = fn(getSnapshot());
  snapshot = { ...next, hydrated: true };
  writeStorage(next);
  for (const l of listeners) l();
}

/* ------------------------------------------------------------------ */
/* ID helpers                                                           */
/* ------------------------------------------------------------------ */

function nextId(existing: readonly string[], prefix: string, pad = 0): string {
  let max = 0;
  const re = new RegExp(`^${prefix}(\\d+)$`);
  for (const id of existing) {
    const m = re.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  const n = String(max + 1);
  return `${prefix}${pad ? n.padStart(pad, "0") : n}`;
}

/* ------------------------------------------------------------------ */
/* Actions                                                              */
/* ------------------------------------------------------------------ */

export const actions = {
  loadSample() {
    update((s) => {
      const interview = buildSampleInterview();
      const findings = buildReferenceFindings();
      const hypothesis = buildSampleHypothesis();
      const classifications = buildReferenceClassifications();
      return {
        interviews: [interview, ...s.interviews.filter((i) => i.id !== interview.id)],
        findings: [...findings, ...s.findings.filter((f) => f.interviewId !== interview.id)],
        hypotheses: [hypothesis, ...s.hypotheses.filter((h) => h.id !== hypothesis.id)],
        classifications: [
          ...classifications,
          ...s.classifications.filter((c) => c.hypothesisId !== hypothesis.id),
        ],
      };
    });
  },

  resetDemo() {
    update(() => EMPTY);
  },

  addInterview(input: { title: string; context: string; rawText: string; interviewerLabels?: string[] }): Interview {
    const s = getSnapshot();
    const id = nextId(s.interviews.map((i) => i.id), "int-", 3);
    const interview = buildInterview({
      id,
      title: input.title.trim() || `Interview ${id}`,
      context: input.context.trim(),
      source: "upload",
      rawText: input.rawText,
      interviewerLabels: input.interviewerLabels,
    });
    update((st) => ({ ...st, interviews: [...st.interviews, interview] }));
    return interview;
  },

  removeInterview(id: string) {
    update((s) => {
      const findingIds = new Set(s.findings.filter((f) => f.interviewId === id).map((f) => f.id));
      return {
        ...s,
        interviews: s.interviews.filter((i) => i.id !== id),
        findings: s.findings.filter((f) => f.interviewId !== id),
        classifications: s.classifications.filter((c) => !findingIds.has(c.findingId)),
      };
    });
  },

  setInterviewerLabels(id: string, labels: string[]) {
    update((s) => ({
      ...s,
      interviews: s.interviews.map((i) => (i.id === id ? withInterviewerLabels(i, labels) : i)),
    }));
  },

  addFinding(input: Omit<Finding, "id">): Finding {
    const s = getSnapshot();
    const prefix = input.origin === "ai" ? "AI" : "M";
    const finding: Finding = { ...input, id: nextId(s.findings.map((f) => f.id), prefix) };
    update((st) => ({ ...st, findings: [...st.findings, finding] }));
    return finding;
  },

  addFindings(inputs: Omit<Finding, "id">[]): Finding[] {
    const created: Finding[] = [];
    for (const input of inputs) created.push(actions.addFinding(input));
    return created;
  },

  removeFinding(id: string) {
    update((s) => ({
      ...s,
      findings: s.findings.filter((f) => f.id !== id),
      classifications: s.classifications.filter((c) => c.findingId !== id),
    }));
  },

  addHypothesis(statement: string): Hypothesis {
    const s = getSnapshot();
    const hypothesis: Hypothesis = {
      id: nextId(s.hypotheses.map((h) => h.id), "H"),
      statement: statement.trim(),
      origin: "user",
    };
    update((st) => ({ ...st, hypotheses: [...st.hypotheses, hypothesis] }));
    return hypothesis;
  },

  removeHypothesis(id: string) {
    update((s) => ({
      ...s,
      hypotheses: s.hypotheses.filter((h) => h.id !== id),
      classifications: s.classifications.filter((c) => c.hypothesisId !== id),
    }));
  },

  setClassification(c: Classification) {
    update((s) => ({
      ...s,
      classifications: [
        ...s.classifications.filter((x) => !(x.hypothesisId === c.hypothesisId && x.findingId === c.findingId)),
        c,
      ],
    }));
  },

  removeClassification(hypothesisId: string, findingId: string) {
    update((s) => ({
      ...s,
      classifications: s.classifications.filter((x) => !(x.hypothesisId === hypothesisId && x.findingId === findingId)),
    }));
  },
};

/** Test-only helper to reset the in-memory store. */
export function __resetStoreForTests() {
  snapshot = null;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  for (const l of listeners) l();
}
