# FounderSignal — Evaluation

This document records what has actually been evaluated in the current prototype, how, and with what result. It separates **historical** results (from the proposal), **actual** results (from this repository, reproducible with `npm test` and `npm run test:e2e`), and **proposed** evaluation that has not happened.

## 1. Research questions

- **RQ1 (product):** How can an AI-assisted tool help early-stage founders turn customer-interview transcripts into traceable evidence for evaluating their business assumptions?
- **RQ2 (technical):** How accurately can a language model identify customer problems and conflicting statements while preserving verifiable links to the original interview text?
- **RQ3 (use):** Does an evidence board organised by hypothesis change what a founder decides to investigate next, compared with a plain AI summary?

The nano demo does not answer these conclusively. It demonstrates the workflow (RQ1), establishes the verification component and test harness needed for RQ2, and provides the artefact a future RQ3 session would use.

## 2. Methodology

### 2.1 What is under test
1. **The deterministic quote verifier** (`src/lib/verifier/`): given a candidate quotation and a claimed turn, does it return the right status, the right source location and the right warnings?
2. **The transcript parser**: are turns split correctly with exact offsets, including Unicode speaker names and Windows line endings?
3. **The hypothesis status rule**: does it follow the stated rule and exclude unverified evidence?
4. **The application**: does the full demo sequence work in a real browser without console errors?

### 2.2 How it is tested
- **Unit/integration tests (Vitest, jsdom):** `src/lib/__tests__/*.test.ts`. The verifier cases are data-driven from `src/data/evaluation-cases.ts`, which is also what the Evaluation page runs live, so the page and the tests cannot drift apart.
- **Browser tests (Playwright, system Google Chrome, production build):** `e2e/demo-flow.spec.ts` executes the 13-step demo script, the upload flow and malformed-input handling, and asserts that no console errors occur.
- **Static checks:** `tsc --noEmit`, `eslint .`, `next build`.

### 2.3 Test dataset
One fictional interview, `int-001` (`public/samples/interview-001-football.txt`): 32 turns (16 participant), about organising amateur football in Buenos Aires. Written by the author for the proposal's worked example and extended with filler, tangents and qualifying statements. It contains one planted contradiction pair (F1/F2 vs F3/F4), one discounted compliment (F6) answering a deliberately leading question, a payments problem (F5) that is real but irrelevant to H1, and a workaround description (F7).

### 2.4 Reference labels
`src/data/reference-annotations.json`: seven findings with type, exact quote, source turn, relationship to H1 (`SUPPORTS`/`CONTRADICTS`/`NOT_RELEVANT`), a strength qualifier (`direct`/`indirect`/`partial`), reasoning and an ambiguity note where relevant. Gold status for H1: **MIXED**. These are reference labels written by one annotator; they are not infallible ground truth and no second labelling pass has been done.

## 3. Historical preliminary result (proposal, October 2026)

A small Python quote checker was run on nine hand-written candidate quotations: **3 verified, 4 review, 2 unverified**; the three meaning-changing edits scored 0.93–0.99 on character similarity. This motivated the rule that approximate matches are never auto-accepted. **That code and its inputs are not in this repository and were not re-run.** The results below come from a new TypeScript implementation and new test cases.

## 4. Actual results (this repository)

Commands and outcomes as executed on 16 November 2026 on macOS, Node 22.16:

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | pass (0 errors) |
| Lint | `npm run lint` | pass (0 warnings) |
| Unit/integration | `npm test` | **49 passed, 0 failed** (3 files) |
| Production build | `npm run build` | pass; 8 routes |
| Browser e2e | `npm run test:e2e` | **3 passed, 0 failed**; 0 console errors |

### 4.1 Verifier cases (17 constructed cases, all pass)

| Case | Category | Expected | Actual | Similarity | Key warnings |
|---|---|---|---|---|---|
| E01 | Exact match | VERIFIED | VERIFIED | 1.00 | — |
| E02 | Capitalization | VERIFIED | VERIFIED | 1.00 | NORMALIZED_MATCH |
| E03 | Whitespace / line break | VERIFIED | VERIFIED | 1.00 | NORMALIZED_MATCH |
| E04 | Punctuation / apostrophes | VERIFIED | VERIFIED | 1.00 | NORMALIZED_MATCH |
| E05 | Changed number (four → fourteen) | REVIEW | REVIEW | 0.91 | APPROXIMATE_MATCH, MEANING_RISK_NUMBER |
| E06 | Changed number (two → 3) | REVIEW | REVIEW | 0.93 | APPROXIMATE_MATCH, MEANING_RISK_NUMBER |
| E07 | Added negation (one word) | REVIEW | REVIEW | 0.90 | APPROXIMATE_MATCH, MEANING_RISK_NEGATION |
| E07b | Added negation (three-word edit) | REVIEW | REVIEW | 0.83 | APPROXIMATE_MATCH, MEANING_RISK_NEGATION |
| E08 | Removed negation (don’t → ∅) | REVIEW | REVIEW | 0.88 | APPROXIMATE_MATCH, MEANING_RISK_NEGATION |
| E09 | Wrong turn | REVIEW | REVIEW | 1.00 | WRONG_TURN (correct turn 20 returned) |
| E10 | Interviewer speech | REVIEW | REVIEW | 1.00 | INTERVIEWER_SPEECH |
| E11 | Fabricated | UNVERIFIED | UNVERIFIED | 0.37 | — |
| E12 | Fabricated (faithful paraphrase) | UNVERIFIED | UNVERIFIED | 0.41 | — |
| E13 | Ambiguous short phrase | REVIEW | REVIEW | 1.00 | WRONG_TURN, AMBIGUOUS_LOCATION, SHORT_QUOTE |
| E14 | Missing speaker turn (99) | REVIEW | REVIEW | 1.00 | INVALID_TURN (located in turn 20) |
| E15 | Empty input | UNVERIFIED | UNVERIFIED | 0.00 | EMPTY_QUOTE |
| E16 | Wrapped in curly quotes | VERIFIED | VERIFIED | 1.00 | — |

Tally: 5 verified, 9 review, 3 unverified. Three of the meaning-changing edits (E05, E06, E07) score 0.90–0.93, reproducing the proposal's observation that character similarity alone would accept them; E07b and E08 fall below 0.90 and are caught by the explicit negation check, which is why that check does not depend on the similarity threshold.

Two of these cases (E07b and the Unicode speaker-name test) were added after the first browser run **failed**: the original rule returned UNVERIFIED for a three-word negation edit, and the parser rejected "Lucía:" as a label. Both fixes are covered by tests now. This is recorded here rather than hidden.

### 4.2 Reference annotations
All seven findings verify against the transcript at their recorded turns: F1–F4 by exact match, F5–F7 by normalised match (straight vs. curly apostrophes), with the original passage displayed. H1 computes to **MIXED** (2 supporting and 2 contradicting verified findings, 1 interview on each side, 3 not relevant, 0 excluded). This matches the gold status.

### 4.3 Status-rule cases (all pass)
Support from one interview → INSUFFICIENT; from two → SUPPORTED; contradiction from two → CONTRADICTED; mixed within one → MIXED; only irrelevant → INSUFFICIENT; unverified evidence excluded; several findings from one interview counted once.

### 4.4 Browser run
The e2e suite drives the exact demo sequence: load sample → transcript with 32 numbered turns → board with four finding types and an empty review queue → View source lands on turn 10 with the exact passage highlighted and in the viewport → verifier presets produce VERIFIED / REVIEW / UNVERIFIED → editing the quote recomputes live → a fabricated candidate added to the board appears only in the review queue → H1 shows MIXED with the right findings in each column, the prepared interpretation and next question → a classified-but-unverified finding is listed as excluded → a new hypothesis starts INSUFFICIENT → the Evaluation page reports 17 of 17 → state survives reload → Reset demo clears it. Zero console errors.

## 5. Pre-stated success criteria and their status

| Question | Metric | Pre-stated target | Status |
|---|---|---|---|
| RQ2 traceability | Unverified quotes displayed as verified | 0 | 0 on the sample, by construction and by tests. Not yet audited on model output. |
| RQ2 extraction | Precision / recall of findings vs. gold (type + span overlap ≥ 0.5) | ≥ 0.80 / ≥ 0.70 | **Not measured.** No model extraction has been run. |
| RQ2 contradictions | Planted pairs surfaced | ≥ 3 of 4 | **Not measured.** Only one pair exists in one interview; it is surfaced, but 1 of 1 is not a rate. |
| RQ2 classification | Agreement with gold labels | ≥ 0.80 | **Not measured.** Displayed labels are the gold labels. |
| RQ2 interpretation | Verified quotes whose claim misreads the source | Reported with examples | **Not started.** Requires model-generated claims. |
| RQ3 usefulness | Change in stated next question after the hypothesis view | Reported descriptively | **Not started.** No sessions; conditional on IRB determination. |

None of the model-dependent targets can be claimed. A single synthetic interview cannot establish them.

## 6. Limitations

- **Synthetic, single, author-written interview.** Cleaner than real speech; planted contradictions; vocabulary close to the schema; performance on natural interviews is unknown.
- **No model in the loop.** Everything labelled "finding" or "classification" in the demo is a manual annotation; the AI adapter is untested.
- **Provenance ≠ interpretation.** The verifier cannot tell that a correctly quoted sentence has been read wrongly.
- **Narrow meaning-risk detection.** Numbers and negations only. Tense, hedging ("probably"), dropped qualifiers and pronoun changes pass through as ordinary approximate matches (REVIEW if similar enough, otherwise UNVERIFIED), without a specific warning.
- **Similarity windows are token-based.** A candidate that stitches two distant sentences together is treated as fabricated even if both halves exist.
- **One annotator, no agreement rate.**
- **The status rule's two-interview requirement** means the demo cannot show SUPPORTED or CONTRADICTED; this is intended, but it limits what a single-interview demo can illustrate.

## 7. Proposed future evaluation

1. Build the 6–8 transcript synthetic set with ≥ 4 planted contradiction pairs and discounted statements; second blind labelling pass ≥ 3 days later; report agreement.
2. Run extraction with a configured provider; report the raw pre-verifier alteration rate, precision/recall by type, and the error taxonomy (quote altered, hallucinated, mistyped, contradiction missed, classification wrong because hypothesis ambiguous); one revision cycle with before/after numbers.
3. Hand-audit every displayed finding for misinterpretation.
4. Feedback sessions (3–5 peers, written consent, IRB exemption first): plain AI summary vs. hypothesis view, order alternated; record each participant's proposed next question.
5. Hands-on trial of one existing tool with the same transcripts to test whether the hypothesis-first workflow can be reproduced there.
