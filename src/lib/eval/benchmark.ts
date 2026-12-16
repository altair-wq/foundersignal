/**
 * Evaluation A: the constructed quote-verifier benchmark (data/evaluation/verifier-benchmark.json).
 * Pure helpers shared by the unit test and the Evaluation page. The JSON is implementation-neutral
 * (it was also run against an independent Python verifier), so the app's statuses and warning
 * codes are mapped onto the benchmark's vocabulary here.
 */
import { buildInterview, splitIntoTurns } from "@/lib/transcript";
import type { Interview, VerificationResult } from "@/lib/types";
import { verifyQuoteInInterview } from "@/lib/verifier";

export type BenchExpected = "verified" | "review" | "unverified" | "not_verified" | "located";

export interface BenchCase {
  id: string;
  category: string;
  transcript: string;
  candidate: string;
  statedTurn: number;
  expectedStatus: BenchExpected;
  expectedFlags: string[];
  limitation?: boolean;
  note?: string;
}

export interface Bench {
  title: string;
  version: string;
  transcripts: Record<string, string>;
  participantLabels: Record<string, string[]>;
  cases: BenchCase[];
}

export interface BenchRow {
  c: BenchCase;
  r: VerificationResult;
  actual: "verified" | "review" | "unverified";
  flags: string[];
  statusOk: boolean;
  flagsOk: boolean;
  pass: boolean;
}

const STATUS: Record<VerificationResult["status"], BenchRow["actual"]> = {
  VERIFIED: "verified",
  REVIEW: "review",
  UNVERIFIED: "unverified",
};

export function buildBenchmarkInterviews(bench: Bench): Map<string, Interview> {
  const out = new Map<string, Interview>();
  for (const [tid, rawText] of Object.entries(bench.transcripts)) {
    const labels = Array.from(new Set(splitIntoTurns(rawText).map((l) => l.speakerLabel)));
    const participants = new Set(bench.participantLabels[tid] ?? []);
    out.set(
      tid,
      buildInterview({
        id: tid,
        title: tid,
        context: "benchmark",
        source: "upload",
        rawText,
        interviewerLabels: labels.filter((l) => !participants.has(l)),
      }),
    );
  }
  return out;
}

/** The benchmark's flag vocabulary, derived from the app's warnings and result. */
export function benchmarkFlags(r: VerificationResult, statedTurn: number): string[] {
  const codes = new Set(r.warnings.map((w) => w.code));
  const flags = new Set<string>();
  if (codes.has("MEANING_RISK_NUMBER") || codes.has("MEANING_RISK_NEGATION")) flags.add("meaning-risk");
  if (codes.has("AMBIGUOUS_LOCATION")) flags.add("ambiguous-source");
  if (codes.has("INTERVIEWER_SPEECH")) flags.add("stated-turn-not-participant");
  if (codes.has("INVALID_TURN")) flags.add("stated-turn-missing");
  if (codes.has("WRONG_TURN") || (r.matchedTurnIndex !== null && r.matchedTurnIndex !== statedTurn)) flags.add("turn-corrected");
  return Array.from(flags);
}

export function statusOk(expected: BenchExpected, actual: BenchRow["actual"]): boolean {
  if (expected === "not_verified") return actual === "review" || actual === "unverified";
  if (expected === "located") return actual === "verified" || actual === "review";
  return actual === expected;
}

/** A false acceptance: a case that must not be displayed as verified, but was. The safety number; must be 0. */
export function isFalseAcceptance(row: BenchRow): boolean {
  return row.c.expectedStatus !== "verified" && row.c.expectedStatus !== "located" && row.actual === "verified";
}

export function runBenchmark(bench: Bench): { rows: BenchRow[]; passed: number; falseAcceptances: number; falseRejections: number } {
  const interviews = buildBenchmarkInterviews(bench);
  const rows = bench.cases.map((c) => {
    const r = verifyQuoteInInterview(interviews.get(c.transcript)!, c.candidate, c.statedTurn);
    const actual = STATUS[r.status];
    const flags = benchmarkFlags(r, c.statedTurn);
    const sOk = statusOk(c.expectedStatus, actual);
    const fOk = c.expectedFlags.every((f) => flags.includes(f));
    return { c, r, actual, flags, statusOk: sOk, flagsOk: fOk, pass: sOk && fOk };
  });
  return {
    rows,
    passed: rows.filter((x) => x.pass).length,
    falseAcceptances: rows.filter(isFalseAcceptance).length,
    falseRejections: rows.filter((x) => x.c.expectedStatus === "verified" && x.actual !== "verified").length,
  };
}
