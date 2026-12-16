import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { InterviewList, LoadSampleButton } from "@/components/interviews/interview-list";
import { UploadTranscript } from "@/components/interviews/upload-transcript";
import { Panel } from "@/components/ui/card";

export const metadata: Metadata = { title: "Interviews · FounderSignal" };

export default function InterviewsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Interview repository"
        title="Interviews"
        description="Transcripts are split into numbered speaker turns with stable character offsets, so every quotation can be traced back to the exact passage. Only participant turns count as customer evidence."
        actions={<LoadSampleButton />}
      />
      <div className="space-y-8">
        <InterviewList />
        <Panel title="Import a transcript" description="Optional. Plain-text transcripts only.">
          <UploadTranscript />
        </Panel>
      </div>
    </>
  );
}
