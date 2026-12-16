import type { Metadata } from "next";
import { HypothesisTracker } from "@/components/hypotheses/hypothesis-tracker";

export const metadata: Metadata = { title: "Hypotheses · FounderSignal" };

export default function HypothesesPage() {
  return <HypothesisTracker />;
}
