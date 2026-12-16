import type { VerificationStatus, WarningCode } from "@/lib/types";

/**
 * Newly constructed verifier test cases for the sample interview (int-001).
 *
 * These are NOT the nine historical cases from the proposal's Python
 * experiment; that code and its inputs are not in this repository. They are
 * written to cover the same categories (exact, normalized, changed number,
 * added/removed negation, wrong turn, interviewer speech, fabricated) plus a
 * few extra edge cases. The same list drives the unit tests and the
 * Evaluation page, so the page always shows real verifier output.
 */
export interface EvaluationCase {
  id: string;
  category: string;
  description: string;
  turnIndex: number;
  quote: string;
  expected: VerificationStatus;
  /** Warnings that must be present for the case to count as passing. */
  expectWarnings?: WarningCode[];
  /** Turn where the source should be located (if any). */
  expectTurn?: number | null;
}

export const EVALUATION_CASES: EvaluationCase[] = [
  {
    id: "E01",
    category: "Exact match",
    description: "Verbatim copy from the claimed participant turn.",
    turnIndex: 6,
    quote: "We spent ages trying to find a pitch for Friday",
    expected: "VERIFIED",
    expectTurn: 6,
  },
  {
    id: "E02",
    category: "Capitalization",
    description: "Lower-cased copy of a participant sentence.",
    turnIndex: 10,
    quote: "the booking is annoying but the dropping out is what actually kills games",
    expected: "VERIFIED",
    expectWarnings: ["NORMALIZED_MATCH"],
    expectTurn: 10,
  },
  {
    id: "E03",
    category: "Whitespace",
    description: "Extra spaces and a line break inside the quote.",
    turnIndex: 6,
    quote: "two people   dropped out\nbecause it was too late",
    expected: "VERIFIED",
    expectWarnings: ["NORMALIZED_MATCH"],
    expectTurn: 6,
  },
  {
    id: "E04",
    category: "Punctuation / apostrophes",
    description: "Straight apostrophe and missing final period versus curly apostrophe in the source.",
    turnIndex: 20,
    quote: "I still haven't been paid back by two people from the game in September",
    expected: "VERIFIED",
    expectWarnings: ["NORMALIZED_MATCH"],
    expectTurn: 20,
  },
  {
    id: "E05",
    category: "Changed number",
    description: "'four' changed to 'fourteen'; similarity stays above 0.9.",
    turnIndex: 10,
    quote: "only fourteen people showed up, so we cancelled",
    expected: "REVIEW",
    expectWarnings: ["APPROXIMATE_MATCH", "MEANING_RISK_NUMBER"],
    expectTurn: 10,
  },
  {
    id: "E06",
    category: "Changed number (digits)",
    description: "'two hours' became '2 hours' and then '3 hours'. Digit vs. word is tolerated; a different value is not.",
    turnIndex: 8,
    quote: "Like 3 hours spread over the afternoon",
    expected: "REVIEW",
    expectWarnings: ["MEANING_RISK_NUMBER"],
    expectTurn: 8,
  },
  {
    id: "E07",
    category: "Added negation",
    description: "'I'd definitely use' became 'I'd definitely not use'.",
    turnIndex: 24,
    quote: "I'd definitely not use something like that",
    expected: "REVIEW",
    expectWarnings: ["MEANING_RISK_NEGATION"],
    expectTurn: 24,
  },
  {
    id: "E07b",
    category: "Added negation (multi-word edit)",
    description: "'showed up' became 'did not show up': three word edits, similarity about 0.83. Must still reach REVIEW with a negation warning.",
    turnIndex: 10,
    quote: "only four people did not show up, so we cancelled",
    expected: "REVIEW",
    expectWarnings: ["MEANING_RISK_NEGATION"],
    expectTurn: 10,
  },
  {
    id: "E08",
    category: "Removed negation",
    description: "'I don't love doing that' became 'I love doing that'. Character similarity is below 0.9, so the token-level near-match rule must catch it.",
    turnIndex: 22,
    quote: "I love doing that",
    expected: "REVIEW",
    expectWarnings: ["MEANING_RISK_NEGATION"],
    expectTurn: 22,
  },
  {
    id: "E09",
    category: "Wrong turn",
    description: "Real quote from turn 20 attributed to turn 10.",
    turnIndex: 10,
    quote: "I feel like the bad guy",
    expected: "REVIEW",
    expectWarnings: ["WRONG_TURN"],
    expectTurn: 20,
  },
  {
    id: "E10",
    category: "Interviewer speech",
    description: "Quote copied from the interviewer's leading question.",
    turnIndex: 23,
    quote: "If there were an app that let you book a pitch and track who's coming and who paid",
    expected: "REVIEW",
    expectWarnings: ["INTERVIEWER_SPEECH"],
    expectTurn: 23,
  },
  {
    id: "E11",
    category: "Fabricated",
    description: "Plausible but never said.",
    turnIndex: 10,
    quote: "We would happily pay a monthly subscription for a booking app",
    expected: "UNVERIFIED",
    expectTurn: null,
  },
  {
    id: "E12",
    category: "Fabricated (paraphrase)",
    description: "A faithful paraphrase presented as a quote. Correct meaning, but not what was said.",
    turnIndex: 8,
    quote: "The search took me around two hours in total",
    expected: "UNVERIFIED",
    expectTurn: null,
  },
  {
    id: "E13",
    category: "Ambiguous match",
    description: "A short filler phrase ('I mean') that occurs in several turns, attributed to a turn where it does not occur.",
    turnIndex: 2,
    quote: "I mean",
    expected: "REVIEW",
    expectWarnings: ["WRONG_TURN", "AMBIGUOUS_LOCATION", "SHORT_QUOTE"],
  },
  {
    id: "E14",
    category: "Missing speaker turn",
    description: "Real quote attributed to turn 99, which does not exist.",
    turnIndex: 99,
    quote: "I feel like the bad guy",
    expected: "REVIEW",
    expectWarnings: ["INVALID_TURN"],
    expectTurn: 20,
  },
  {
    id: "E15",
    category: "Empty input",
    description: "Only punctuation and spaces.",
    turnIndex: 6,
    quote: "  ... \"\" ",
    expected: "UNVERIFIED",
    expectWarnings: ["EMPTY_QUOTE"],
  },
  {
    id: "E16",
    category: "Surrounding quotation marks",
    description: "Candidate wrapped in curly quotes; the marks should be ignored.",
    turnIndex: 16,
    quote: "“a shared Google Sheet one guy set up for who’s in”",
    expected: "VERIFIED",
    expectTurn: 16,
  },
];
