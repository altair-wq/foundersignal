"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Help, Input, Label, Textarea } from "@/components/ui/field";
import { Callout } from "@/components/ui/card";
import { guessInterviewerLabels, splitIntoTurns } from "@/lib/transcript";
import { useWorkspace } from "@/store/use-workspace";

const MAX_BYTES = 2_000_000;

export function UploadTranscript() {
  const { actions } = useWorkspace();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rawText, setRawText] = useState("");
  const [title, setTitle] = useState("");
  const [context, setContext] = useState("");
  const [error, setError] = useState<string | null>(null);

  const parsed = rawText.trim() ? splitIntoTurns(rawText) : [];
  const labels = Array.from(new Set(parsed.map((p) => p.speakerLabel)));
  const guessed = parsed.length ? guessInterviewerLabels(parsed) : [];

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!/\.txt$/i.test(file.name) && file.type !== "text/plain") {
      setError("Please choose a plain-text (.txt) file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That file is larger than 2 MB. Please split the transcript.");
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) {
        setError("The file is empty.");
        setRawText("");
        return;
      }
      setRawText(text);
      setFileName(file.name);
      if (!title) setTitle(file.name.replace(/\.txt$/i, ""));
    } catch {
      setError("The file could not be read.");
    }
  }

  function onSubmit() {
    setError(null);
    if (parsed.length === 0) {
      setError("No speaker turns found. Each turn should start with a speaker label and a colon, e.g. “Interviewer: …”.");
      return;
    }
    const interview = actions.addInterview({ title, context, rawText });
    router.push(`/interviews/${interview.id}`);
  }

  return (
    <div className="space-y-4">
      <Callout tone="neutral" title="What upload does (and does not do)">
        Uploaded transcripts are split into numbered speaker turns and can be used for manual quotation verification.
        They are <strong>not</strong> analysed automatically unless an AI provider is configured; no findings are
        invented for them.
      </Callout>

      <div>
        <Label htmlFor="transcript-file">Transcript file (.txt)</Label>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <input
            id="transcript-file"
            ref={fileRef}
            type="file"
            accept=".txt,text/plain"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <Button onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden /> Choose file
          </Button>
          <span className="text-sm text-ink-muted">{fileName ?? "No file selected"}</span>
        </div>
        <Help>
          Format: one speaker per turn, starting with a label and a colon. A sample file is available at{" "}
          <a className="underline" href="/samples/interview-001-football.txt" download>
            /samples/interview-001-football.txt
          </a>
          .
        </Help>
      </div>

      <div>
        <Label htmlFor="transcript-paste">Or paste the transcript</Label>
        <Textarea
          id="transcript-paste"
          className="mt-1 font-mono text-[13px]"
          placeholder={"Interviewer: Can you walk me through the last game you organised?\nParticipant: Sure. Last Friday…"}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            setFileName(null);
          }}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="transcript-title">Title</Label>
          <Input id="transcript-title" className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Interview 2, Lucía" />
        </div>
        <div>
          <Label htmlFor="transcript-context">Context</Label>
          <Input id="transcript-context" className="mt-1" value={context} onChange={(e) => setContext(e.target.value)} placeholder="Who, where, what it was about" />
        </div>
      </div>

      {parsed.length > 0 ? (
        <div className="rounded-lg border border-line bg-surface-muted px-4 py-3 text-sm text-ink-muted">
          Parsed <strong className="text-ink">{parsed.length}</strong> turns from{" "}
          <strong className="text-ink">{labels.length}</strong> speaker{labels.length === 1 ? "" : "s"} ({labels.join(", ")}).
          {guessed.length ? ` Guessed interviewer: ${guessed.join(", ")}. You can change roles after import.` : ""}
        </div>
      ) : null}

      {error ? (
        <Callout tone="warning" title="Cannot import">
          {error}
        </Callout>
      ) : null}

      <Button variant="primary" onClick={onSubmit} disabled={!rawText.trim()}>
        Import transcript
      </Button>
    </div>
  );
}
