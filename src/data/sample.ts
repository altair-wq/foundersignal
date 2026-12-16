import { z } from "zod";
import { buildInterview } from "@/lib/transcript";
import {
  FindingTypeSchema,
  RelationSchema,
  RelationStrengthSchema,
  type Classification,
  type Finding,
  type Hypothesis,
  type Interview,
} from "@/lib/types";
import { SAMPLE_INTERVIEW_TEXT } from "./sample-interview-text";
import annotationsJson from "./reference-annotations.json";

export const SAMPLE_INTERVIEW_ID = "int-001";
export const SAMPLE_HYPOTHESIS_ID = "H1";

const AnnotationsSchema = z.object({
  interviewId: z.string(),
  hypothesis: z.object({
    id: z.string(),
    statement: z.string(),
    goldStatus: z.string(),
    goldStatusNote: z.string(),
  }),
  findings: z.array(
    z.object({
      id: z.string(),
      type: FindingTypeSchema,
      claim: z.string(),
      quote: z.string(),
      turnIndex: z.number().int(),
      relation: RelationSchema,
      strength: RelationStrengthSchema.nullable(),
      reasoning: z.string(),
      ambiguity: z.string().nullable(),
    }),
  ),
  nextQuestion: z.object({ question: z.string(), rationale: z.string() }),
});

/** Validated at module load so a malformed annotation file fails loudly. */
export const REFERENCE_ANNOTATIONS = AnnotationsSchema.parse(annotationsJson);

export function buildSampleInterview(): Interview {
  return buildInterview({
    id: SAMPLE_INTERVIEW_ID,
    title: "Mateo, student football organiser",
    context:
      "Fictional customer-discovery interview about organising weekly amateur football games in Buenos Aires. Written for the FounderSignal demonstration; no real participant.",
    participantDescription:
      "Mateo (fictional), university student who organises a weekly five-a-side game for about twelve regulars.",
    source: "sample",
    rawText: SAMPLE_INTERVIEW_TEXT,
    interviewerLabels: ["Interviewer"],
  });
}

export function buildReferenceFindings(): Finding[] {
  return REFERENCE_ANNOTATIONS.findings.map((f) => ({
    id: f.id,
    interviewId: REFERENCE_ANNOTATIONS.interviewId,
    type: f.type,
    claim: f.claim,
    quote: f.quote,
    turnIndex: f.turnIndex,
    origin: "reference_annotation",
    note: f.ambiguity ?? undefined,
  }));
}

export function buildSampleHypothesis(): Hypothesis {
  return {
    id: REFERENCE_ANNOTATIONS.hypothesis.id,
    statement: REFERENCE_ANNOTATIONS.hypothesis.statement,
    origin: "sample",
    interpretation:
      "The interview suggests that finding a pitch is inconvenient, but player dropouts and attendance problems may be a more consequential cause of cancelled games. This is one fictional respondent; it says nothing about the market.",
    nextQuestion: {
      question: REFERENCE_ANNOTATIONS.nextQuestion.question,
      rationale: REFERENCE_ANNOTATIONS.nextQuestion.rationale,
      origin: "prepared",
    },
  };
}

export function buildReferenceClassifications(): Classification[] {
  return REFERENCE_ANNOTATIONS.findings.map((f) => ({
    hypothesisId: REFERENCE_ANNOTATIONS.hypothesis.id,
    findingId: f.id,
    relation: f.relation,
    strength: f.strength ?? undefined,
    reasoning: f.reasoning,
    origin: "reference_annotation",
  }));
}
