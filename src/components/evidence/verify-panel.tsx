"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ExternalLink, FlaskConical, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Help, Input, Label, Select, Textarea } from "@/components/ui/field";
import { Callout, Panel } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { WarningList } from "./finding-card";
import { verifyQuoteInInterview } from "@/lib/verifier";
import { excerpt, FINDING_TYPE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { VERIFIER_DEMOS } from "@/data/verifier-demos";
import { useWorkspace } from "@/store/use-workspace";
import type { FindingType } from "@/lib/types";

export function VerifyPanel({ defaultInterviewId }: { defaultInterviewId?: string }) {
  const ws = useWorkspace();
  const interviews = ws.interviews;
  const [interviewId, setInterviewId] = useState<string>(defaultInterviewId ?? interviews[0]?.id ?? "");
  const interview = ws.interviewById[interviewId] ?? interviews[0];
  const firstParticipant = interview?.turns.find((t) => t.role === "participant")?.index ?? 1;
  const [turnIndex, setTurnIndex] = useState<number>(firstParticipant);
  const [quote, setQuote] = useState("");
  const [hasRun, setHasRun] = useState(false);
  const [presetKey, setPresetKey] = useState<string | null>(null);

  const [addType, setAddType] = useState<FindingType>("problem");
  const [addClaim, setAddClaim] = useState("");
  const [added, setAdded] = useState<string | null>(null);

  const result = useMemo(() => {
    if (!hasRun || !interview) return null;
    return verifyQuoteInInterview(interview, quote, turnIndex);
  }, [hasRun, interview, quote, turnIndex]);

  const preset = presetKey ? VERIFIER_DEMOS.find((d) => d.key === presetKey) : undefined;
  const presetStillIntact = preset && preset.quote === quote && preset.turnIndex === turnIndex && preset.interviewId === interviewId;

  if (!interview) {
    return (
      <Callout tone="neutral" title="Load an interview first">
        The verifier needs a transcript to check quotations against.
      </Callout>
    );
  }

  function loadPreset(key: string) {
    const d = VERIFIER_DEMOS.find((x) => x.key === key);
    if (!d) return;
    if (ws.interviewById[d.interviewId]) setInterviewId(d.interviewId);
    setTurnIndex(d.turnIndex);
    setQuote(d.quote);
    setPresetKey(key);
    setHasRun(true);
    setAdded(null);
  }

  function addToBoard() {
    if (!result || !interview) return;
    const finding = ws.actions.addFinding({
      interviewId: interview.id,
      type: addType,
      claim: addClaim.trim() || `Manually entered candidate (${FINDING_TYPE_LABEL[addType].toLowerCase()})`,
      quote: quote.trim(),
      turnIndex,
      origin: "manual",
    });
    setAdded(finding.id);
    setAddClaim("");
  }

  return (
    <Panel
      id="verify"
      title={
        <span className="inline-flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-accent" aria-hidden /> Verify a quotation
        </span>
      }
      description="Deterministic check of provenance: can this exact wording be found in the claimed participant turn? No language model is involved. Results update as you edit."
    >
      <div className="mb-4 flex flex-wrap gap-2" data-testid="verifier-presets">
        {VERIFIER_DEMOS.map((d) => (
          <Button key={d.key} size="sm" variant={presetKey === d.key && presetStillIntact ? "primary" : "secondary"} onClick={() => loadPreset(d.key)} data-testid={`preset-${d.key}`}>
            {d.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-3">
          {interviews.length > 1 ? (
            <div>
              <Label htmlFor="verify-interview">Interview</Label>
              <Select
                id="verify-interview"
                className="mt-1"
                value={interview.id}
                onChange={(e) => {
                  setInterviewId(e.target.value);
                  const iv = ws.interviewById[e.target.value];
                  setTurnIndex(iv?.turns.find((t) => t.role === "participant")?.index ?? 1);
                  setPresetKey(null);
                }}
              >
                {interviews.map((iv) => (
                  <option key={iv.id} value={iv.id}>
                    {iv.id} · {iv.title}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div>
            <Label htmlFor="verify-turn">Claimed speaker turn</Label>
            <Select id="verify-turn" className="mt-1" value={turnIndex} onChange={(e) => setTurnIndex(Number(e.target.value))} data-testid="verify-turn">
              {interview.turns.map((t) => (
                <option key={t.id} value={t.index}>
                  Turn {t.index} · {t.speakerLabel}
                  {t.role === "interviewer" ? " (interviewer)" : ""} · {excerpt(t.text, 60)}
                </option>
              ))}
            </Select>
            <Help>Pick the turn the quotation is attributed to. Choosing an interviewer turn demonstrates case 8.</Help>
          </div>
          <div>
            <Label htmlFor="verify-quote">Candidate quotation</Label>
            <Textarea
              id="verify-quote"
              className="mt-1"
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="Paste or type the quotation exactly as proposed…"
              data-testid="verify-quote"
            />
            <Help>Try changing a number (four → fourteen) or adding “not” to see a meaning-risk warning.</Help>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="primary" onClick={() => setHasRun(true)} disabled={!quote.trim()} data-testid="verify-run">
              Verify quote
            </Button>
            {hasRun ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setHasRun(false);
                  setQuote("");
                  setPresetKey(null);
                  setAdded(null);
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        <div>
          {!result ? (
            <div className="flex h-full min-h-40 items-center justify-center rounded-lg border border-dashed border-line-strong bg-surface-muted p-6 text-center text-sm text-ink-muted">
              Load a preset or enter a quotation and press “Verify quote”. The result is computed by the same verifier that
              checks every finding on this board.
            </div>
          ) : (
            <div className="rounded-lg border border-line bg-surface p-4" data-testid="verify-result" data-status={result.status}>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={result.status} size="lg" />
                {preset && presetStillIntact ? (
                  <span className="text-xs text-ink-muted">
                    Preset expected <strong>{STATUS_LABEL[preset.expected]}</strong>
                    {preset.expected === result.status ? " · verifier agrees" : " · verifier DISAGREES"}
                  </span>
                ) : hasRun && preset ? (
                  <span className="text-xs text-ink-muted">Edited from preset · recomputed live</span>
                ) : null}
              </div>
              <p className="mt-2 text-sm leading-6 text-ink">{result.explanation}</p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-ink-subtle">Match</dt>
                  <dd className="font-medium">{result.matchKind}</dd>
                </div>
                <div>
                  <dt className="text-ink-subtle">Similarity</dt>
                  <dd className="font-medium tabular-nums">{result.similarityScore.toFixed(2)}</dd>
                </div>
                <div>
                  <dt className="text-ink-subtle">Located in</dt>
                  <dd className="font-medium">{result.matchedTurnIndex ? `turn ${result.matchedTurnIndex}` : "—"}</dd>
                </div>
              </dl>
              {result.sourceSpan ? (
                <div className="mt-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    {result.status === "VERIFIED" ? "Original passage" : "Closest original passage"}
                  </div>
                  <blockquote className="mt-1 rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm leading-6 text-ink">
                    “{result.sourceSpan.text}”
                  </blockquote>
                  <Link
                    href={`/interviews/${interview.id}?turn=${result.sourceSpan.turnIndex}&start=${result.sourceSpan.start}&end=${result.sourceSpan.end}`}
                    className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-accent-ink hover:underline"
                    data-testid="verify-open-source"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Open passage in transcript
                  </Link>
                </div>
              ) : null}
              <WarningList warnings={result.warnings} />

              <div className="mt-4 border-t border-line pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">Add to Evidence Board as a manual finding</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-[150px_1fr_auto]">
                  <Select value={addType} onChange={(e) => setAddType(e.target.value as FindingType)} aria-label="Finding type">
                    {(Object.keys(FINDING_TYPE_LABEL) as FindingType[]).map((t) => (
                      <option key={t} value={t}>
                        {FINDING_TYPE_LABEL[t]}
                      </option>
                    ))}
                  </Select>
                  <Input value={addClaim} onChange={(e) => setAddClaim(e.target.value)} placeholder="One-sentence interpretation (optional)" aria-label="Claim" />
                  <Button onClick={addToBoard} data-testid="verify-add">
                    <Plus className="h-4 w-4" aria-hidden /> Add
                  </Button>
                </div>
                <Help>
                  The finding keeps its computed status ({STATUS_LABEL[result.status]}). Anything other than Verified lands in the review
                  queue and is excluded from hypothesis counts.
                </Help>
                {added ? (
                  <p className="mt-2 text-sm text-emerald-800" data-testid="verify-added">
                    Added as <span className="font-mono">{added}</span>.
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
