import type { VerificationStatus } from "@/lib/types";

/**
 * Preloaded examples for the interactive verification panel. Only the INPUTS
 * are stored here; the status is always computed by the real verifier at
 * run time. `expected` is used by tests and shown as "expected" in the UI so
 * the viewer can confirm the verifier agrees.
 */
export interface VerifierDemo {
  key: string;
  label: string;
  description: string;
  interviewId: string;
  turnIndex: number;
  quote: string;
  expected: VerificationStatus;
}

export const VERIFIER_DEMOS: VerifierDemo[] = [
  {
    key: "exact",
    label: "A. Exact quotation",
    description: "Copied verbatim from Mateo's answer in turn 10.",
    interviewId: "int-001",
    turnIndex: 10,
    quote: "only four people showed up, so we cancelled",
    expected: "VERIFIED",
  },
  {
    key: "number",
    label: "B. Meaning-changing near-match",
    description: "One number changed: four became fourteen. Character similarity stays high.",
    interviewId: "int-001",
    turnIndex: 10,
    quote: "only fourteen people showed up, so we cancelled",
    expected: "REVIEW",
  },
  {
    key: "fabricated",
    label: "C. Fabricated quotation",
    description: "Plausible-sounding, but Mateo never said it.",
    interviewId: "int-001",
    turnIndex: 10,
    quote: "We would happily pay a monthly subscription for a booking app",
    expected: "UNVERIFIED",
  },
];
