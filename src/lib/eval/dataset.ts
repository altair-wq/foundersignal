/**
 * Loader for the evaluation data under data/evaluation/ (Node only: used by
 * tests and scripts, never imported by client components).
 */
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { buildInterview } from "@/lib/transcript";
import { FindingTypeSchema, HypothesisStatusSchema, RelationSchema, type Interview } from "@/lib/types";

export const DATA_DIR = path.join(process.cwd(), "data", "evaluation");

export const GoldFindingSchema = z.object({
  id: z.string(),
  type: FindingTypeSchema,
  claim: z.string(),
  quote: z.string(),
  turnIndex: z.number().int().positive(),
});
export type GoldFinding = z.infer<typeof GoldFindingSchema>;

/** Per-interview status under the rule (SUPPORTS/CONTRADICTS/MIXED/INSUFFICIENT). */
export const InterviewStatusSchema = z.enum(["SUPPORTS", "CONTRADICTS", "MIXED", "INSUFFICIENT"]);
export type InterviewStatus = z.infer<typeof InterviewStatusSchema>;

export const GoldHypothesisSchema = z.object({
  id: z.string(),
  text: z.string(),
  goldLabels: z.record(z.string(), RelationSchema),
  goldStatus: InterviewStatusSchema,
  note: z.string().optional(),
  labelNotes: z.record(z.string(), z.string()).optional(),
});

export const GoldInterviewSchema = z.object({
  interviewId: z.string(),
  split: z.enum(["dev", "held_out"]),
  product: z.string(),
  source: z.string(),
  turnConvention: z.string(),
  audit: z.record(z.string(), z.unknown()),
  findings: z.array(GoldFindingSchema),
  hypotheses: z.array(GoldHypothesisSchema),
});
export type GoldInterview = z.infer<typeof GoldInterviewSchema>;

export const PlantedPairSchema = z.object({
  id: z.string(),
  hypothesis: z.string(),
  supports: z.string(),
  contradicts: z.string(),
  why: z.string(),
});
export type PlantedPair = z.infer<typeof PlantedPairSchema>;

export const HypothesesFileSchema = z.object({
  product: z.string(),
  hypotheses: z.array(z.object({ id: z.string(), text: z.string() })),
  labelingGuideline: z.record(z.string(), z.string()),
  statusRule: z.record(z.string(), z.string()),
  split: z.object({ dev: z.array(z.string()), held_out: z.array(z.string()), rule: z.string() }),
  expectedStatus: z.record(z.string(), HypothesisStatusSchema),
  expectedStatusNote: z.string().optional(),
  plantedContradictions: z.array(PlantedPairSchema),
  withinInterviewContradictions: z.array(PlantedPairSchema).optional(),
  targetsFromProposal: z.record(z.string(), z.unknown()),
});
export type HypothesesFile = z.infer<typeof HypothesesFileSchema>;

export interface EvalDataset {
  dir: string;
  hypotheses: HypothesesFile;
  /** interviewId -> gold annotations */
  gold: Map<string, GoldInterview>;
  /** interviewId -> parsed Interview (1-based turns, "I" as interviewer) */
  interviews: Map<string, Interview>;
}

export function loadHypotheses(dir: string = DATA_DIR): HypothesesFile {
  return HypothesesFileSchema.parse(JSON.parse(fs.readFileSync(path.join(dir, "hypotheses.json"), "utf-8")));
}

export function loadTranscript(dir: string, interviewId: string): Interview {
  const rawText = fs.readFileSync(path.join(dir, "transcripts", `${interviewId}.txt`), "utf-8");
  return buildInterview({
    id: interviewId,
    title: `Evaluation interview ${interviewId}`,
    context: "Fictional customer-discovery interview about organising pickup football in Buenos Aires.",
    source: "upload",
    rawText,
    interviewerLabels: ["I"],
  });
}

export function loadDataset(dir: string = DATA_DIR): EvalDataset {
  const hypotheses = loadHypotheses(dir);
  const gold = new Map<string, GoldInterview>();
  const interviews = new Map<string, Interview>();
  const files = fs
    .readdirSync(path.join(dir, "gold"))
    .filter((f) => f.endsWith(".json"))
    .sort();
  for (const f of files) {
    const g = GoldInterviewSchema.parse(JSON.parse(fs.readFileSync(path.join(dir, "gold", f), "utf-8")));
    gold.set(g.interviewId, g);
    interviews.set(g.interviewId, loadTranscript(dir, g.interviewId));
  }
  return { dir, hypotheses, gold, interviews };
}

export function interviewIdsForSplit(ds: EvalDataset, split: "dev" | "held_out" | "all"): string[] {
  if (split === "all") return Array.from(ds.gold.keys());
  return ds.hypotheses.split[split].filter((id) => ds.gold.has(id));
}
