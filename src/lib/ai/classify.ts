import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { RelationSchema } from "@/lib/types";
import { resolveModel, type TokenUsage } from "./provider";

/**
 * Optional model-assisted classification: verified findings x hypotheses ->
 * supports / contradicts / not relevant, with a one-sentence reason and a
 * non-leading next question. Same discipline as extraction: the model only
 * ever sees findings whose quotation already VERIFIED; its labels are stored
 * with origin "ai" and the status rule stays deterministic code.
 *
 * Activated only when ANTHROPIC_API_KEY is set.
 */

export const ClassificationResponseSchema = z.object({
  interviewId: z.string(),
  labels: z.array(
    z.object({
      findingId: z.string(),
      hypothesisId: z.string(),
      relation: RelationSchema,
      reasoning: z.string().min(1),
      /** One concrete, non-leading question for the next interview; empty when not relevant. */
      nextQuestion: z.string(),
    }),
  ),
});
export type ClassificationResponse = z.infer<typeof ClassificationResponseSchema>;

export interface ClassifyInput {
  interviewId: string;
  hypotheses: { id: string; statement: string }[];
  /** Only findings whose quote is VERIFIED should be passed. */
  findings: { id: string; type: string; claim: string; quote: string }[];
}

export interface ClassificationProvider {
  name: string;
  model: string;
  classify(input: ClassifyInput): Promise<ClassificationResponse>;
  lastUsage?: TokenUsage;
}

export function getClassificationProvider(): ClassificationProvider | null {
  if (process.env.ANTHROPIC_API_KEY) return new AnthropicClassifier(resolveModel());
  return null;
}

/** Mirrors data/evaluation/hypotheses.json -> labelingGuideline. Keep the two in step. */
export const LABELING_GUIDELINE = {
  SUPPORTS:
    "The finding is evidence FOR the hypothesis as stated: a problem, past behavior or workaround that the hypothesis predicts. Indirect support (a workaround that presupposes the problem) counts.",
  CONTRADICTS:
    "The finding is evidence AGAINST the hypothesis as stated for this participant, including 'this is not a problem for me' when the hypothesis claims it is the main or a common problem. Partial contradictions count.",
  NOT_RELEVANT:
    "The finding does not bear on the hypothesis, OR the hypothesis premise is absent for this participant (e.g. nobody pays upfront, so a hypothesis about people who pay upfront cannot be tested), OR the finding is a discount (compliment, hypothetical, generic opinion) that must not count as evidence either way.",
};

const SYSTEM_PROMPT = `You are the classification stage of FounderSignal, a customer-discovery copilot. You receive findings extracted from ONE interview whose quotes have been verified against the transcript, plus the founder's current hypotheses. For EVERY (finding, hypothesis) pair output exactly one label.

Labeling guideline:
- SUPPORTS: ${LABELING_GUIDELINE.SUPPORTS}
- CONTRADICTS: ${LABELING_GUIDELINE.CONTRADICTS}
- NOT_RELEVANT: ${LABELING_GUIDELINE.NOT_RELEVANT}

Judge each hypothesis AS STATED, including words like "mainly" and conditions like "who pay upfront". Findings of type "discount" never reach you; they are NOT_RELEVANT by rule. A hypothesis about a behaviour (paying for something, switching, adopting) is supported or contradicted only by evidence about that behaviour; evidence about how big or small a problem is does not, by itself, bear on whether someone would pay to have it solved. Do not infer facts the quote does not contain. "reasoning" is one sentence that cites only the finding. "nextQuestion" is one concrete, non-leading question about past behaviour the founder could ask in the NEXT interview to sharpen this evidence ("Walk me through the last time..."), never "would you use..."; leave it empty for NOT_RELEVANT.
Return a label for every finding id listed, for every hypothesis id listed. Return JSON only, matching the schema.`;

class AnthropicClassifier implements ClassificationProvider {
  name = "anthropic";
  lastUsage?: TokenUsage;
  constructor(public model: string) {}

  async classify(input: ClassifyInput): Promise<ClassificationResponse> {
    const client = new Anthropic();
    const hyps = input.hypotheses.map((h) => `- ${h.id}: ${h.statement}`).join("\n");
    const finds = input.findings
      .map((f) => `[${f.id}] type=${f.type} | claim: ${f.claim} | quote: "${f.quote}"`)
      .join("\n");
    const response = await client.messages.parse({
      model: this.model,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `interviewId: ${input.interviewId}\n\nHypotheses:\n${hyps}\n\nVerified findings (id, type, claim, quote):\n${finds}`,
        },
      ],
      output_config: { format: zodOutputFormat(ClassificationResponseSchema) },
    });
    this.lastUsage = { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
    if (response.stop_reason === "refusal") throw new Error("The model declined to classify these findings.");
    if (!response.parsed_output) throw new Error("The model response did not match the classification schema.");
    const parsed = ClassificationResponseSchema.parse(response.parsed_output);
    // Keep only labels for pairs that were asked for; report what is missing.
    const wanted = new Set<string>();
    for (const f of input.findings) for (const h of input.hypotheses) wanted.add(`${f.id}|${h.id}`);
    const labels = parsed.labels.filter((l) => wanted.has(`${l.findingId}|${l.hypothesisId}`));
    return { interviewId: input.interviewId, labels };
  }
}

/**
 * The Mom Test rule, enforced in code rather than asked of the model: discount findings
 * (compliments, hypotheticals) are NOT_RELEVANT to every hypothesis and are never sent to
 * the classifier. Run 1 showed the model treating hypothetical enthusiasm as evidence.
 */
export const DISCOUNT_REASON = "Discounted finding (compliment, hypothetical or future intention): not evidence by rule.";

/** Pairs the provider did not label, so callers can show them as unclassified rather than guess. */
export function missingPairs(input: ClassifyInput, response: ClassificationResponse): { findingId: string; hypothesisId: string }[] {
  const got = new Set(response.labels.map((l) => `${l.findingId}|${l.hypothesisId}`));
  const out: { findingId: string; hypothesisId: string }[] = [];
  for (const f of input.findings) for (const h of input.hypotheses) if (!got.has(`${f.id}|${h.id}`)) out.push({ findingId: f.id, hypothesisId: h.id });
  return out;
}
