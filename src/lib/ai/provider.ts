import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ExtractionResponseSchema, type ExtractionResponse, type Interview } from "@/lib/types";
import { participantTurns } from "@/lib/transcript";
import { PREPARED_DEMO_MESSAGE, type AiStatus } from "./status";

/**
 * Optional, modular LLM extraction adapter.
 *
 * STATUS: implemented but NOT exercised against a live provider in this
 * repository (no credentials were available during development). It is only
 * activated when ANTHROPIC_API_KEY is set. Without it the application runs in
 * prepared demo mode and never pretends a model call took place.
 */

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface ExtractionProvider {
  name: string;
  model: string;
  extract(interview: Interview): Promise<ExtractionResponse>;
  /** Token usage of the most recent call, when the provider reports it. */
  lastUsage?: TokenUsage;
}

const DEFAULT_MODEL = "claude-opus-5-5";

export function getAiStatus(): AiStatus {
  const provider = getProvider();
  if (!provider) {
    return { configured: false, provider: null, model: null, mode: "prepared-demo", message: PREPARED_DEMO_MESSAGE };
  }
  return {
    configured: true,
    provider: provider.name,
    model: provider.model,
    mode: "ai-configured",
    message: "A language-model provider is configured. Extracted findings are still verified locally before display.",
  };
}

export function getProvider(): ExtractionProvider | null {
  if (process.env.ANTHROPIC_API_KEY) {
    return new AnthropicProvider(process.env.FOUNDERSIGNAL_MODEL ?? DEFAULT_MODEL);
  }
  return null;
}

const SYSTEM_PROMPT = `You extract customer-discovery findings from an interview transcript for an early-stage founder.

Rules:
- Use ONLY the participant's turns provided. Never quote the interviewer.
- Each finding has a type:
  problem: a difficulty the participant reports experiencing.
  workaround: something they already do to cope.
  past_behavior: a specific thing that actually happened (a dated or concrete event), not an opinion.
  discount: compliments, hypothetical commitments, generic enthusiasm. These are weak evidence and must be labelled as such.
- "quote" must be an EXACT, verbatim, contiguous copy of text from a single participant turn. Do not paraphrase, do not fix grammar, do not change numbers or negations, do not merge sentences from different places.
- "turnIndex" is the turn number of the turn the quote comes from (the number after "Turn").
- "claim" is a one-sentence interpretation in your own words.
- One statement is one finding. Quote the whole sentence (or the clause that carries the claim) once; do not split one statement into two findings, and do not report the same fact twice from different sentences of the same turn.
- Type boundaries, with examples from an unrelated domain (a café owner talking about suppliers):
  problem = the difficulty itself, stated as an ongoing condition or the participant's own judgment ("Deliveries are late every week", "Ordering is what eats my mornings").
  past_behavior = one specific episode that happened, usually with a time or a count ("Last Tuesday the milk arrived at noon and we had no lattes until then"). A described episode is past_behavior even if it illustrates a problem.
  workaround = what they do now to cope, a habit, tool or rule ("I keep two extra crates in the back", "I text the driver at 6 am").
  discount = compliments, hypotheticals and future intentions, including hypothetical refusals ("That would be amazing", "I'd never pay for that").
- Prefer specific past behaviour and current workarounds over opinions. Report at most 12 findings.
- Return JSON only, matching the schema.`;

export function resolveModel(): string {
  return process.env.FOUNDERSIGNAL_MODEL ?? DEFAULT_MODEL;
}

class AnthropicProvider implements ExtractionProvider {
  name = "anthropic";
  lastUsage?: TokenUsage;
  constructor(public model: string) {}

  async extract(interview: Interview): Promise<ExtractionResponse> {
    const client = new Anthropic();
    const turns = participantTurns(interview)
      .map((t) => `Turn ${t.index} (${t.speakerLabel}): ${t.text}`)
      .join("\n\n");

    const response = await client.messages.parse({
      model: this.model,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Interview id: ${interview.id}\nContext: ${interview.context}\n\nParticipant turns:\n\n${turns}`,
        },
      ],
      output_config: { format: zodOutputFormat(ExtractionResponseSchema) },
    });

    this.lastUsage = { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
    if (response.stop_reason === "refusal") {
      throw new Error("The model declined to process this transcript.");
    }
    if (!response.parsed_output) {
      throw new Error("The model response did not match the extraction schema.");
    }
    // Validate again with Zod before anything is accepted downstream.
    const parsed = ExtractionResponseSchema.parse(response.parsed_output);
    return { ...parsed, interviewId: interview.id };
  }
}
