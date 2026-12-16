import { NextResponse } from "next/server";
import { z } from "zod";
import { InterviewSchema } from "@/lib/types";
import { getProvider } from "@/lib/ai/provider";
import { verifyQuoteInInterview } from "@/lib/verifier";

export const dynamic = "force-dynamic";

const BodySchema = z.object({ interview: InterviewSchema });

/**
 * POST /api/ai/extract
 * Body: { interview }
 * Runs the configured provider, validates the structured response with Zod,
 * and returns findings together with their locally computed verification.
 * Returns 503 when no provider is configured so the UI can stay honest.
 */
export async function POST(req: Request) {
  const provider = getProvider();
  if (!provider) {
    return NextResponse.json(
      { error: "No AI provider is configured. Set ANTHROPIC_API_KEY to enable extraction. The app runs in prepared demo mode." },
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
    return NextResponse.json({ error: "Invalid interview payload.", issues: parsed.error.issues }, { status: 400 });
  }
  const interview = parsed.data.interview;
  if (interview.turns.length === 0) {
    return NextResponse.json({ error: "The transcript has no speaker turns." }, { status: 400 });
  }

  try {
    const result = await provider.extract(interview);
    const findings = result.findings.map((f) => ({
      ...f,
      verification: verifyQuoteInInterview(interview, f.quote, f.turnIndex),
    }));
    return NextResponse.json({ interviewId: interview.id, provider: provider.name, model: provider.model, findings });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Extraction failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
