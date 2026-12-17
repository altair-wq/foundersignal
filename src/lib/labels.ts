import type {
  FindingOrigin,
  FindingType,
  HypothesisStatus,
  Relation,
  RelationStrength,
  VerificationStatus,
} from "./types";

export const FINDING_TYPE_LABEL: Record<FindingType, string> = {
  problem: "Problem",
  workaround: "Workaround",
  past_behavior: "Past behaviour",
  discount: "Discounted",
};

export const FINDING_TYPE_DESCRIPTION: Record<FindingType, string> = {
  problem: "A difficulty the participant reports experiencing.",
  workaround: "Something the participant already does to cope with the problem.",
  past_behavior: "A specific thing that actually happened, not an opinion.",
  discount: "Compliments, hypotheticals and future promises. Weak evidence (The Mom Test).",
};

export const STATUS_LABEL: Record<VerificationStatus, string> = {
  VERIFIED: "Verified",
  REVIEW: "Needs review",
  UNVERIFIED: "Unverified",
};

export const STATUS_DESCRIPTION: Record<VerificationStatus, string> = {
  VERIFIED: "The quotation was located in the claimed participant turn (exactly, or differing only in case, spacing or punctuation).",
  REVIEW: "Something does not line up: an approximate match, a changed number or negation, a wrong turn, or interviewer speech. A person must look.",
  UNVERIFIED: "The quotation could not be credibly located. It must not be used as evidence.",
};

export const RELATION_LABEL: Record<Relation, string> = {
  SUPPORTS: "Supports",
  CONTRADICTS: "Contradicts",
  NOT_RELEVANT: "Not relevant",
};

export const STRENGTH_LABEL: Record<RelationStrength, string> = {
  direct: "direct",
  indirect: "indirect",
  partial: "partial",
};

export const ORIGIN_LABEL: Record<FindingOrigin, string> = {
  reference_annotation: "Reference annotation",
  manual: "Entered manually",
  ai: "AI-extracted",
};

export const ORIGIN_DESCRIPTION: Record<FindingOrigin, string> = {
  reference_annotation: "Prepared in advance for the sample interview with an AI model, outside this app, and reviewed by the author.",
  manual: "Entered by the user in the verification panel.",
  ai: "Proposed by the language model pipeline, then verified locally.",
};

export const HYPOTHESIS_STATUS_LABEL: Record<HypothesisStatus, string> = {
  SUPPORTED: "Supported",
  CONTRADICTED: "Contradicted",
  MIXED: "Mixed evidence",
  INSUFFICIENT: "Insufficient evidence",
};

export function excerpt(text: string, max = 90): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : t.slice(0, max - 1).trimEnd() + "…";
}
