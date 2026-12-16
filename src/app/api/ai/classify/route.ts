import { NextResponse } from "next/server";
import { z } from "zod";
import { FindingSchema, HypothesisSchema, InterviewSchema } from "@/lib/types";
import { getClassificationProvider, missingPairs } from "@/lib/ai/classify";
import { verifyQuoteInInterview } from "@/lib/verifier";

export const dynamic = "force-dynamic";

const BodySchema = z.object({
  interview: InterviewSchema,
  findings: z.array(FindingSchema),
  hypotheses: z.array(HypothesisSchema),
});

/**
 * POST /api/ai/classify
 * Body: { interview, findings, hypotheses }
 * Re-verifies every finding server-side and sends ONLY the VERIFIED ones to the
 * configured provider. Returns labels with origin "ai" plus the pairs that were
 * skipped (unverified finding) or left unlabelled by the model. 503 when no
 * provider is configured.
 */
export async function POST(req: Request) {
  const provider = getClassificationProvider();
  if (!provider) {
    return NextResponse.json(
      { error: "No AI provider is configured. Set ANTHROPIC_API_KEY to enable classification." },
      { status: 503 },
    );
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON." }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload.", issues: parsed.error.issues }, { status: 400 });
  }
  const { interview, findings, hypotheses } = parsed.data;
  if (hypotheses.length === 0) return NextResponse.json({ error: "No hypotheses to classify against." }, { status: 400 });

  const verified = findings.filter(
    (f) => f.interviewId === interview.id && verifyQuoteInInterview(interview, f.quote, f.turnIndex).status === "VERIFIED",
  );
  const skipped = findings.filter((f) => !verified.includes(f)).map((f) => f.id);
  if (verified.length === 0) {
    return NextResponse.json({ interviewId: interview.id, labels: [], skippedUnverified: skipped, missing: [] });
  }
  const input = {
    interviewId: interview.id,
    hypotheses: hypotheses.map((h) => ({ id: h.id, statement: h.statement })),
    findings: verified.map((f) => ({ id: f.id, type: f.type, claim: f.claim, quote: f.quote })),
  };
  try {
    const result = await provider.classify(input);
    return NextResponse.json({
      interviewId: interview.id,
      provider: provider.name,
      model: provider.model,
      labels: result.labels.map((l) => ({ ...l, origin: "ai" as const })),
      skippedUnverified: skipped,
      missing: missingPairs(input, result),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Classification failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
