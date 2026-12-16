import type {
  Classification,
  Finding,
  HypothesisStatus,
  Relation,
  VerificationResult,
} from "./types";

export interface ClassifiedFinding {
  finding: Finding;
  classification: Classification;
  verification: VerificationResult;
}

export interface HypothesisAnalysis {
  status: HypothesisStatus;
  supporting: ClassifiedFinding[];
  contradicting: ClassifiedFinding[];
  notRelevant: ClassifiedFinding[];
  /** Classified findings whose quotation is not VERIFIED; shown but never counted. */
  excluded: ClassifiedFinding[];
  /** Distinct interview IDs with at least one verified supporting finding. */
  supportingInterviews: string[];
  contradictingInterviews: string[];
  /** Findings without any classification for this hypothesis. */
  unclassifiedFindingIds: string[];
  statusExplanation: string;
}

/**
 * Operational status rule (visible, not model judgment):
 *  SUPPORTED    >= 2 distinct interviews support and none contradict
 *  CONTRADICTED >= 2 distinct interviews contradict and none support
 *  MIXED        >= 1 supporting AND >= 1 contradicting verified finding
 *  INSUFFICIENT everything else
 * Only VERIFIED quotations count. Counts are distinct interviews, so several
 * findings from one interview are counted once.
 */
export function computeStatus(
  supportingInterviews: ReadonlySet<string>,
  contradictingInterviews: ReadonlySet<string>,
): HypothesisStatus {
  const s = supportingInterviews.size;
  const c = contradictingInterviews.size;
  if (s >= 2 && c === 0) return "SUPPORTED";
  if (c >= 2 && s === 0) return "CONTRADICTED";
  if (s >= 1 && c >= 1) return "MIXED";
  return "INSUFFICIENT";
}

export function analyzeHypothesis(args: {
  hypothesisId: string;
  findings: readonly Finding[];
  classifications: readonly Classification[];
  verificationById: Readonly<Record<string, VerificationResult>>;
}): HypothesisAnalysis {
  const { hypothesisId, findings, classifications, verificationById } = args;
  const byFinding = new Map(findings.map((f) => [f.id, f]));
  const relevant = classifications.filter((c) => c.hypothesisId === hypothesisId);

  const supporting: ClassifiedFinding[] = [];
  const contradicting: ClassifiedFinding[] = [];
  const notRelevant: ClassifiedFinding[] = [];
  const excluded: ClassifiedFinding[] = [];
  const supportingInterviews = new Set<string>();
  const contradictingInterviews = new Set<string>();

  for (const c of relevant) {
    const finding = byFinding.get(c.findingId);
    const verification = verificationById[c.findingId];
    if (!finding || !verification) continue;
    const item: ClassifiedFinding = { finding, classification: c, verification };
    if (verification.status !== "VERIFIED") {
      excluded.push(item);
      continue;
    }
    const bucket: Record<Relation, ClassifiedFinding[]> = {
      SUPPORTS: supporting,
      CONTRADICTS: contradicting,
      NOT_RELEVANT: notRelevant,
    };
    bucket[c.relation].push(item);
    if (c.relation === "SUPPORTS") supportingInterviews.add(finding.interviewId);
    if (c.relation === "CONTRADICTS") contradictingInterviews.add(finding.interviewId);
  }

  const classifiedIds = new Set(relevant.map((c) => c.findingId));
  const unclassifiedFindingIds = findings.filter((f) => !classifiedIds.has(f.id)).map((f) => f.id);

  const status = computeStatus(supportingInterviews, contradictingInterviews);
  return {
    status,
    supporting,
    contradicting,
    notRelevant,
    excluded,
    supportingInterviews: Array.from(supportingInterviews),
    contradictingInterviews: Array.from(contradictingInterviews),
    unclassifiedFindingIds,
    statusExplanation: explainStatus(status, supportingInterviews.size, contradictingInterviews.size, supporting.length, contradicting.length),
  };
}

export function explainStatus(
  status: HypothesisStatus,
  supportingInterviewCount: number,
  contradictingInterviewCount: number,
  supportingFindingCount: number,
  contradictingFindingCount: number,
): string {
  const si = `${supportingInterviewCount} interview${supportingInterviewCount === 1 ? "" : "s"}`;
  const ci = `${contradictingInterviewCount} interview${contradictingInterviewCount === 1 ? "" : "s"}`;
  switch (status) {
    case "SUPPORTED":
      return `Verified supporting evidence from ${si} and no contradicting evidence. This is the strongest statement the tool makes; it is not market validation.`;
    case "CONTRADICTED":
      return `Verified contradicting evidence from ${ci} and no supporting evidence.`;
    case "MIXED":
      return `${supportingFindingCount} verified finding${supportingFindingCount === 1 ? "" : "s"} support and ${contradictingFindingCount} contradict, across ${si} supporting and ${ci} contradicting. The evidence pulls in both directions.`;
    default:
      return `Not enough verified evidence to apply the rule: ${si} supporting, ${ci} contradicting. At least two distinct interviews on one side (and none on the other) are needed for SUPPORTED or CONTRADICTED.`;
  }
}
