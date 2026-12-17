import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Transcript                                                          */
/* ------------------------------------------------------------------ */

export const SpeakerRoleSchema = z.enum(["interviewer", "participant"]);
export type SpeakerRole = z.infer<typeof SpeakerRoleSchema>;

/**
 * One speaker turn. `index` is 1-based and stable for the life of the
 * interview. `start`/`end` are character offsets of `text` inside the
 * interview's `rawText`, so any span inside the turn can be mapped back to
 * the original document.
 */
export const TurnSchema = z.object({
  id: z.string(),
  index: z.number().int().positive(),
  speakerLabel: z.string(),
  role: SpeakerRoleSchema,
  text: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});
export type Turn = z.infer<typeof TurnSchema>;

export const InterviewSourceSchema = z.enum(["sample", "upload"]);

export const InterviewSchema = z.object({
  id: z.string(),
  title: z.string(),
  context: z.string(),
  participantDescription: z.string().optional(),
  source: InterviewSourceSchema,
  rawText: z.string(),
  turns: z.array(TurnSchema),
  /** Speaker labels the user has designated as interviewers. */
  interviewerLabels: z.array(z.string()),
});
export type Interview = z.infer<typeof InterviewSchema>;

/* ------------------------------------------------------------------ */
/* Findings                                                            */
/* ------------------------------------------------------------------ */

export const FindingTypeSchema = z.enum([
  "problem",
  "workaround",
  "past_behavior",
  "discount",
]);
export type FindingType = z.infer<typeof FindingTypeSchema>;

/** Where a finding came from. Displayed honestly in the UI. */
export const FindingOriginSchema = z.enum([
  "reference_annotation", // prepared in advance (AI-drafted, author-reviewed) for the sample interview
  "manual", // entered by the user in the verification panel
  "ai", // produced by the optional LLM pipeline
]);
export type FindingOrigin = z.infer<typeof FindingOriginSchema>;

export const FindingSchema = z.object({
  id: z.string(),
  interviewId: z.string(),
  type: FindingTypeSchema,
  claim: z.string(),
  /** Candidate quotation exactly as proposed by the annotator / model. */
  quote: z.string(),
  /** 1-based speaker-turn index the annotator / model attributed it to. */
  turnIndex: z.number().int(),
  origin: FindingOriginSchema,
  /** Optional note from the annotator about ambiguity. */
  note: z.string().optional(),
});
export type Finding = z.infer<typeof FindingSchema>;

/* ------------------------------------------------------------------ */
/* Verification                                                        */
/* ------------------------------------------------------------------ */

export const VerificationStatusSchema = z.enum([
  "VERIFIED",
  "REVIEW",
  "UNVERIFIED",
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export type WarningCode =
  | "NORMALIZED_MATCH" // differs only in case / whitespace / punctuation
  | "APPROXIMATE_MATCH" // close but not identical
  | "MEANING_RISK_NUMBER" // a number differs from the source
  | "MEANING_RISK_NEGATION" // a negation was added or removed
  | "WRONG_TURN" // found in a different turn than claimed
  | "INVALID_TURN" // claimed turn does not exist
  | "INTERVIEWER_SPEECH" // the located text was spoken by the interviewer
  | "AMBIGUOUS_LOCATION" // the text appears in more than one turn
  | "SHORT_QUOTE" // very short quotation, weak as evidence
  | "EMPTY_QUOTE"
  | "BELOW_THRESHOLD"; // closest passage exists but is not close enough

export interface VerificationWarning {
  code: WarningCode;
  message: string;
}

export interface SourceSpan {
  turnIndex: number;
  /** Offsets relative to the turn's text. */
  start: number;
  end: number;
  /** Offsets relative to the interview's rawText. */
  absoluteStart: number;
  absoluteEnd: number;
  /** The original passage, copied from the transcript (never reconstructed). */
  text: string;
}

export interface VerificationResult {
  status: VerificationStatus;
  /** Turn where the quotation (or its closest match) was located, if any. */
  matchedTurnIndex: number | null;
  sourceSpan: SourceSpan | null;
  /** Deterministic character similarity in [0, 1]; 1 for exact matches. */
  similarityScore: number;
  warnings: VerificationWarning[];
  explanation: string;
  /** How the match was established. */
  matchKind: "exact" | "normalized" | "approximate" | "none";
}

export interface VerifyQuoteInput {
  interviewId: string;
  candidateQuote: string;
  claimedTurnIndex: number;
}

/* ------------------------------------------------------------------ */
/* Hypotheses                                                          */
/* ------------------------------------------------------------------ */

export const RelationSchema = z.enum(["SUPPORTS", "CONTRADICTS", "NOT_RELEVANT"]);
export type Relation = z.infer<typeof RelationSchema>;

/** Qualifier shown alongside a relation; it does not change the status rule. */
export const RelationStrengthSchema = z.enum(["direct", "indirect", "partial"]);
export type RelationStrength = z.infer<typeof RelationStrengthSchema>;

export const ClassificationOriginSchema = z.enum([
  "reference_annotation",
  "manual",
  "ai",
]);
export type ClassificationOrigin = z.infer<typeof ClassificationOriginSchema>;

export const ClassificationSchema = z.object({
  hypothesisId: z.string(),
  findingId: z.string(),
  relation: RelationSchema,
  strength: RelationStrengthSchema.optional(),
  reasoning: z.string(),
  origin: ClassificationOriginSchema,
});
export type Classification = z.infer<typeof ClassificationSchema>;

export const HypothesisStatusSchema = z.enum([
  "SUPPORTED",
  "CONTRADICTED",
  "MIXED",
  "INSUFFICIENT",
]);
export type HypothesisStatus = z.infer<typeof HypothesisStatusSchema>;

export const NextQuestionSchema = z.object({
  question: z.string(),
  rationale: z.string(),
  origin: z.enum(["prepared", "ai"]),
});
export type NextQuestion = z.infer<typeof NextQuestionSchema>;

export const HypothesisSchema = z.object({
  id: z.string(),
  statement: z.string(),
  origin: z.enum(["sample", "user"]),
  /** Prepared interpretation shown for the sample hypothesis. */
  interpretation: z.string().optional(),
  nextQuestion: NextQuestionSchema.optional(),
});
export type Hypothesis = z.infer<typeof HypothesisSchema>;

/* ------------------------------------------------------------------ */
/* AI extraction (optional pipeline)                                   */
/* ------------------------------------------------------------------ */

export const ExtractionResponseSchema = z.object({
  interviewId: z.string(),
  findings: z.array(
    z.object({
      id: z.string(),
      type: FindingTypeSchema,
      claim: z.string().min(1),
      quote: z.string().min(1),
      turnIndex: z.number().int(),
    }),
  ),
});
export type ExtractionResponse = z.infer<typeof ExtractionResponseSchema>;
