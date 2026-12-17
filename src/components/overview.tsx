"use client";

import Link from "next/link";
import { ArrowRight, FileText, FlaskConical, ShieldCheck, Target, Waypoints } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { LoadSampleButton } from "@/components/interviews/interview-list";
import { ResetDemoButton } from "@/components/layout/sidebar";
import { Callout, Card, Stat } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { useWorkspace } from "@/store/use-workspace";
import { useAiStatus } from "@/store/use-ai-status";

const STEPS = [
  { href: "/interviews", icon: FileText, title: "1. Interview repository", text: "Load or import a transcript. It is split into numbered speaker turns with exact character offsets." },
  { href: "/evidence", icon: Waypoints, title: "2. Evidence board", text: "Findings are proposed (here: prepared in advance with an AI model and reviewed), then every quotation is checked against the transcript by deterministic code." },
  { href: "/hypotheses", icon: Target, title: "3. Hypothesis tracker", text: "State an assumption. See what supports it, what contradicts it, what is irrelevant, and what to ask next." },
  { href: "/evaluation", icon: FlaskConical, title: "4. Evaluation", text: "What has actually been tested, with live verifier output and the pre-stated targets that have not been measured." },
];

export function Overview() {
  const ws = useWorkspace();
  const ai = useAiStatus();
  const verified = ws.findings.filter((f) => ws.verificationById[f.id]?.status === "VERIFIED").length;

  return (
    <>
      <PageHeader
        eyebrow="FounderSignal"
        title="From interview transcript to traceable evidence"
        description="An AI customer-discovery copilot for early-stage founders. The AI proposes findings, deterministic verification checks every quotation against the source, and the founder interprets the evidence against explicit business assumptions."
        actions={
          <>
            <LoadSampleButton />
            {ws.sampleLoaded ? (
              <LinkButton href="/interviews/int-001" variant="secondary">
                Open sample transcript <ArrowRight className="h-4 w-4" aria-hidden />
              </LinkButton>
            ) : null}
          </>
        }
      />

      <div className="space-y-6">
        <Callout tone={ai.configured ? "success" : "info"} title={ai.configured ? "AI extraction configured" : "Prepared demo mode"}>
          {ai.loading ? "Checking configuration…" : ai.message}{" "}
          {!ai.configured && !ai.loading ? "The sample findings were prepared in advance with an AI model and reviewed; the verifier, source navigation and hypothesis rule are real and run in the browser." : null}
        </Callout>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Interviews" value={ws.hydrated ? ws.interviews.length : "–"} hint={ws.sampleLoaded ? "includes the fictional sample" : "none loaded"} />
          <Stat label="Findings" value={ws.hydrated ? ws.findings.length : "–"} hint="candidate quotations" />
          <Stat label="Verified quotations" value={ws.hydrated ? verified : "–"} hint={ws.findings.length ? `${ws.findings.length - verified} in review queue` : "nothing to verify yet"} />
          <Stat label="Hypotheses" value={ws.hydrated ? ws.hypotheses.length : "–"} hint="assumptions under evaluation" />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {STEPS.map((s) => (
            <Link key={s.href} href={s.href} className="group">
              <Card className="flex h-full gap-4 p-5 transition-colors group-hover:border-line-strong">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-surface-muted text-ink">
                  <s.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-semibold text-ink">{s.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-ink-muted">{s.text}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-accent" aria-hidden />
            <h3 className="font-semibold text-ink">What this prototype does not do</h3>
          </div>
          <ul className="mt-2 grid gap-1.5 text-sm leading-6 text-ink-muted sm:grid-cols-2">
            <li>It does not validate startup ideas or declare a market need proven.</li>
            <li>It does not replace the founder’s judgment; it organises evidence for it.</li>
            <li>Quote verification checks provenance, not whether the interpretation is right.</li>
            <li>One fictional interview cannot establish any of the pre-stated accuracy targets.</li>
          </ul>
          <div className="mt-4 max-w-xs">
            <ResetDemoButton size="md" />
          </div>
        </Card>
      </div>
    </>
  );
}
