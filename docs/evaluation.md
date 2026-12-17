# FounderSignal — Evaluation

This document records what has actually been evaluated in the current prototype, how, and with what result. It separates **historical** results (from the proposal), **actual** results (from this repository, reproducible with `npm test`, `npm run test:e2e` and `npm run eval`), and **proposed** evaluation that has not happened.

Sections 2.3–2.4 and 4.1–4.4 describe the state presented on 1 December 2026. Sections 2.5, 4.5, 4.6 and 8 were added on 16 December 2026 with the evaluation set, the verifier benchmark and the evaluation pipeline.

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

### 2.5 Evaluation set and pipeline (added 16 December 2026)
`data/evaluation/`: eight fictional interviews about the same product (INT-01 is the proposal's interview; INT-02–06 were drafted with an AI assistant on 30 November, INT-07–08, written with fillers, tangents and self-corrections, on 16 December), 60 reference findings, four hypotheses (H1 booking, H2 dropouts, H3 chasing payment after paying upfront, H4 willingness to pay), a label for every finding × hypothesis, seven planted cross-interview contradiction pairs, and a development / held-out split (INT-01–04 / INT-05–08). The annotation rules are in `data/evaluation/ANNOTATION_GUIDELINES.md`. Labels were AI-drafted and become gold only after the author's audit, recorded in each gold file's `audit` block; the number of labels changed (or the blind-pass agreement rate) is reported with the results.

`npm run eval` (`scripts/run-evaluation.ts`) runs, for each selected interview: model extraction through the same adapter the app uses → deterministic verification of every proposed quote → model classification of the **VERIFIED** findings only (`src/lib/ai/classify.ts`) → the status rule → scoring (`src/lib/eval/score.ts`). Definitions:

- **Displayed** = `VERIFIED`. `REVIEW` and `UNVERIFIED` findings are counted but never displayed, so *unverified quotes displayed* is 0 by construction; the **misquote rate** (share of model findings not VERIFIED) is the honest pre-verifier number the proposal promised.
- **Finding match (proposal rule):** same turn, same type, and the model's verified span covers ≥ 50% of the gold quote; greedy one-to-one. Span-only precision/recall are reported next to it; the difference is the *mistyped* bucket.
- **Classification accuracy:** agreement with the gold label over matched findings × hypotheses, plus the accuracy on the subset where gold is not `NOT_RELEVANT` (80% of pairs are not relevant, so the overall number flatters).
- **Hypothesis status:** `computeStatus` on the model's labels of displayed findings vs the same rule on the gold labels of the scored interviews.
- **Contradiction surfaced:** both findings of a planted pair matched and labelled as gold says.
- **Error buckets:** quote altered → review; quote altered → unverified with a close passage (similarity ≥ 0.6); hallucinated (nothing similar); mistyped; displayed but not in gold; gold missed. The interpretation audit (claim misreads a verified quote) is done by hand on the displayed findings.

The scorer is tested on itself (`src/lib/__tests__/eval-score.test.ts`): gold fed back as model output reads 1.0 on every metric; a deliberately damaged copy drops (precision, recall, accuracy, pairs) and shows every bucket. An independent Python implementation of the same scorer, written before the TypeScript one, gives the same ceiling and the same qualitative drop; it is not in this repository.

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

### 4.5 Constructed verifier benchmark, before and after (16 December 2026)

`data/evaluation/verifier-benchmark.json` holds 29 candidate quotations in 12 categories against three short transcripts (one in Spanish with accented speaker labels), each with an expected outcome written before the TypeScript verifier was run on it. On 16 December the expectations for three wrong-turn cases and two ambiguous-source cases were loosened so that either implementation's designed behaviour passes (see `docs/progress.md` 9.4); the false-acceptance counts below do not depend on that change. The benchmark was also run against an independent Python verifier. `src/lib/__tests__/verifier-benchmark.test.ts` asserts it; the Evaluation page runs it live.

| | Verifier as presented on 1 Dec | Verifier after 16 Dec fixes |
|---|---|---|
| cases passed | 25 / 29 | **29 / 29** |
| false acceptances (must not be verified, but was) | **2** | **0** |
| false rejections (authentic, not verified) | 1 | 0 |
| right status, expected flag missing | 1 | 0 |

What the benchmark found in the 1 December verifier, and the fixes (`src/lib/verifier/normalize.ts`, `verify.ts`):

1. **Decimal and thousands separators collapsed (E03, E04).** Normalisation dropped every punctuation character, so "4.5" and "45" (and "4.500" and "4500") were a `NORMALIZED_MATCH` and were **VERIFIED**. Fix: a `.` or `,` between two digits is kept; the number check then compares "4.5" with "45" and sends the candidate to REVIEW with `MEANING_RISK_NUMBER`.
2. **Decomposed accents (B04).** "más" typed as `a` + U+0301 did not match the precomposed "más" and fell to an approximate match (REVIEW). Fix: a letter followed by combining marks is composed (NFC) during normalisation; the offset map keeps the composed letter's full original span so the displayed passage is intact.
3. **Interviewer echo (C03).** When the claimed turn was an interviewer turn containing the words, the verifier stopped there (REVIEW, `INTERVIEWER_SPEECH`) without noticing the participant had said the same words. Fix: participant turns are searched first; if found, the result points at the participant's turn with `WRONG_TURN` + `INTERVIEWER_SPEECH`.

Documented limitation kept in the benchmark (K01): an exact substring that drops a negation by truncation ("chased them, honestly" from "I haven't chased them, honestly") is VERIFIED. Textual provenance holds and the meaning changed; only the interpretation audit catches it.

### 4.6 Model evaluation runs (to be filled from results/eval/)

Reported from `results/eval/<tag>/report.md`. Each run names its provider and model; replay runs (`--provider replay`) are mechanics checks and are never reported as results.

| Run | Date | Model | Split | Misquote rate | Precision | Recall | Classification (all / relevant) | Pairs surfaced | Notes |
|---|---|---|---|---|---|---|---|---|---|
| `run1_dev` | 17 Dec 2026 (02:23–02:33 UTC) | claude-sonnet-5-5 | dev (INT-01–04) | **0.00** (34/34 VERIFIED) | 0.65 (span-only 0.77) | **0.76** (span-only 0.90) | **0.92** / 0.95 (n = 104 / 20) | 1 of 2 scored | baseline, unrevised prompts; all four statuses as expected; 8 calls; labels unaudited |
| `run1_heldout` | 17 Dec 2026 (02:23 UTC) | claude-sonnet-5-5 | held-out (INT-05–08) | **0.00** (37/37 VERIFIED) | 0.54 (span-only 0.70) | 0.65 (span-only 0.84) | **0.90** / 0.95 (n = 104 / 21) | 1 of 3 scored | baseline, unrevised prompts; 8 calls, 12.9k input + 19.8k output tokens, 130 s; labels unaudited |
| `run2_dev` | 17 Dec 2026 | claude-sonnet-5-5 | dev | **0.00** (35/35) | 0.60 (span-only 0.71) | **0.72** (span-only 0.86) | **0.90** / 0.90 (n = 100 / 19) | 1 of 2 | baseline **repeat**, identical prompts: measures run-to-run variation; H4 MIXED vs INSUFFICIENT |
| `run2_heldout` | 17 Dec 2026 | claude-sonnet-5-5 | held-out | **0.00** (39/39) | 0.56 (span-only 0.74) | **0.71** (span-only 0.94) | **0.91** / 0.95 (n = 116 / 22) | 1 of 3 | baseline **repeat**; H4 MIXED vs INSUFFICIENT |
| `run3_dev` | 17 Dec 2026 | claude-sonnet-5-5 | dev | **0.00** (35/35) | 0.60 (span-only 0.71) | **0.72** (span-only 0.86) | **0.90** / 0.90 (n = 100 / 19) | 1 of 2 | **revision 1** (discount rule in code, one statement = one finding, type examples, behaviour-hypothesis rule); all four statuses correct |
| `run3_heldout` | 17 Dec 2026 | claude-sonnet-5-5 | held-out | **0.00** (36/36) | 0.67 (span-only 0.72) | **0.77** (span-only 0.84) | **0.94** / **1.00** (n = 104 / 19) | 1 of 3 | **revision 1**; all four statuses correct for the first time on this half; mistyped 7 → 2 |

**Protocol deviation.** The first dev run was interrupted, so the INT-05–08 half was run and read first, and revision 1 was specified from errors seen on both halves. INT-05–08 is therefore not a held-out set for revision 1; every number below is in-sample. Revision 1 bundled four changes (discount rule in code; one statement = one finding; one example per type; a classifier sentence that behaviour hypotheses need evidence about the behaviour), so their effects cannot be separated. Pooled over all eight interviews (`npm run rescore`, `results/eval/run{1,2,3}_pooled/`): precision 0.59 / 0.58 → 0.63, recall 0.70 / 0.72 → 0.75, classification 0.91 / 0.91 → 0.92, planted pairs 3 / 4 → 3 of 7 (4 / 5 → 5 under a lenient overlap rule), H4 status wrong / wrong → right. Strict recall on the 11 gold findings that contradict a hypothesis was 4, 5 and 5 of 11, against 27, 25 and 26 of 33 for supporting findings.

**Revision 1 (run 3) against the two baselines.** On the INT-05–08 half, strict precision rose from 0.54 / 0.56 to 0.67 (+0.11, beyond the ±0.06 run-to-run band), recall from 0.65 / 0.71 to 0.77, classification from 0.90 / 0.91 to 0.94 (1.00 on the gold-relevant pairs), and mistyped findings fell from 6–7 to 2. H4 now comes out INSUFFICIENT on both halves in run 3, as gold says, where both baselines had it MIXED on the held-out half: the discount rule enforced in code removed the hypothetical-enthusiasm errors. On the development half the aggregate numbers did not move beyond noise (identical to run 2 to two decimals, with different individual findings), so the held-out gain should be read as a real but modest improvement, not a large one. Targets after revision: traceability met (0 of 216 quotes across all six runs needed review or were rejected); classification met; recall met on both halves; precision not met (0.60–0.67); contradiction pairs not met (2 of 5 scored in run 3). The two remaining error sources are the same as before: about ten "displayed but not in gold" findings per half, several of which are valid statements the gold did not annotate (to be adjudicated in `audit.csv`, which can only raise precision), and boundary disagreements on where a finding starts, which also cause the missed pair sides (C6, C7: the model quoted a different sentence of the same turn).

**Run-to-run variation.** Run 2 repeats run 1 with identical code and prompts. Between the two, strict precision moved by up to 0.05, strict recall by up to 0.06, classification accuracy by 0.02, and H4's status on the development half flipped (INSUFFICIENT → MIXED). A revision therefore has to move a metric by more than about 0.06 to count as an effect rather than noise; with two runs per configuration this is an informal bound, not a statistical test.

**Run 1 is the baseline on both halves** (same unrevised prompts; the development half was run after the held-out half only because of an interrupted first attempt, and nothing was changed between them). The two halves agree: no misquotation at all, classification above target, strict extraction below target for the same two reasons (type boundaries and split or unannotated findings). On the development half the recall target is met (0.76) and all four statuses come out as expected, including H3 SUPPORTED and H4 INSUFFICIENT; the one failed pair there (C3) is a missed finding (INT-04/F1, the "same twelve people, nobody drops out" statement was quoted by a different sentence of the same turn). The type disagreements run in both directions (`past_behavior` where gold says `problem` on INT-01; `problem` where gold says `past_behavior` on INT-05, INT-08), which says the scheme's boundary is under-specified rather than that the model is biased.

**Run 1, held-out half, read against the targets.** The traceability target is met with margin: every one of the 37 proposed quotations was an exact or normalised copy of a participant turn, so the review queue and the unverified bucket stayed empty. That is a property of this model on short, clean synthetic transcripts, not a general finding. The classification target is met (0.90 overall, 0.95 on the pairs where gold says the finding is relevant). The extraction targets are **not** met under the proposal's strict rule (0.54 / 0.65 against 0.80 / 0.70), and the contradiction target is not met as scored (1 of 3). The error buckets say why, and most of it is not misquotation:

- **Mistyped (6 of 26 span matches).** All six are boundary cases between the categories: `problem` vs `past_behavior` for a described episode ("For two years I was the one who booked…"), `workaround` vs `past_behavior` for "there are always slots if you're willing to play at 10 pm". The span-only numbers (0.70 / 0.84) show the model finds the right passages; the type scheme is where it disagrees with the annotator.
- **Displayed but not in gold (11).** Three are sub-spans of a gold finding that the model split into two sentences (e.g. gold INT-07/F5 "people pay me back the same night … I've never been owed money" came back as two findings), which the one-to-one matching counts as one hit plus one false positive; this also explains two of the five "missed" gold findings and the missed side of pair C6. The remaining extras are statements the gold set did not annotate ("When I stopped, the game just died for three months", "people react with a thumbs up, which means nothing"), several of which an adjudicator would accept as valid findings: the gold set is not exhaustive, so precision against it is a lower bound. `results/eval/run1_heldout/audit.csv` lists every displayed finding with its gold match for that adjudication.
- **Classification errors (10 of 104).** Nine involve `NOT_RELEVANT` pairs labelled `SUPPORTS` or `CONTRADICTS`, concentrated on H4 (willingness to pay): the model treated hypothetical enthusiasm and a hypothetical refusal as evidence, against the guideline that `discount` findings count for nothing. This single pattern flips H4 from the expected INSUFFICIENT to MIXED. Pair C5 (H2) failed on a genuine interpretive disagreement: "the dropouts were a payment problem, not a commitment problem" was labelled SUPPORTS by the model and CONTRADICTS in gold.
- **Hypothesis statuses:** H1, H2, H3 as expected (all MIXED); H4 MIXED vs INSUFFICIENT for the reason above.

Planned revision cycle (to be run on the development half first, then once more on the held-out half): (1) enforce the discount rule in code, so a `discount` finding is never sent to the classifier and is recorded as NOT_RELEVANT deterministically; (2) extraction prompt: quote the whole sentence that carries the claim and do not split one statement into several findings; (3) one example per finding type in the prompt for the problem / past-behaviour boundary. Before/after numbers go in the next row.

## 5. Pre-stated success criteria and their status

| Question | Metric | Pre-stated target | Status |
|---|---|---|---|
| RQ2 traceability | Unverified quotes displayed as verified | 0 | 0 by construction; 0 false acceptances on 17 + 29 constructed cases. The misquote rate of model output is reported per run (4.6). |
| RQ2 extraction | Precision / recall of findings vs. gold (type + span overlap ≥ 0.5) | ≥ 0.80 / ≥ 0.70 | Measured by `npm run eval`; see 4.6. |
| RQ2 contradictions | Planted pairs surfaced | ≥ 3 of 4 in the proposal; now 7 pairs planted, so ≥ 75% of pairs scored (6 of 7 on the full set) | Measured by `npm run eval`; see 4.6. The ratio was fixed on 16 December before any model run. |
| RQ2 classification | Agreement with gold labels | ≥ 0.80 | Measured by `npm run eval` on VERIFIED findings; see 4.6. |
| RQ2 interpretation | Verified quotes whose claim misreads the source | Reported with examples | Hand audit of displayed findings after each run; see 4.6. |
| RQ3 usefulness | Change in stated next question after the hypothesis view | Reported descriptively | **Not started.** No sessions; conditional on IRB determination. |

Until 4.6 holds a run with a named model, none of the model-dependent targets is claimed.

## 6. Limitations

- **Synthetic interviews.** One author-written, seven AI-drafted from the author's customer-discovery work. Cleaner than real speech even with fillers written in; planted contradictions; vocabulary close to the schema; performance on natural interviews is unknown.
- **The demo has no model in the loop.** Everything labelled "finding" or "classification" in the demo is a manual annotation. Model output exists only in `results/eval/` runs.
- **AI-drafted reference labels.** Audited by one person; anchoring on the drafts is possible, which is why a blind second pass is the preferred audit when time allows.
- **Wrong-turn attributions go to REVIEW**, so a correct quote with a wrong turn index counts as not displayed in precision/recall; the app's behaviour is measured as it is.
- **Provenance ≠ interpretation.** The verifier cannot tell that a correctly quoted sentence has been read wrongly.
- **Narrow meaning-risk detection.** Numbers and negations only. Tense, hedging ("probably"), dropped qualifiers and pronoun changes pass through as ordinary approximate matches (REVIEW if similar enough, otherwise UNVERIFIED), without a specific warning.
- **Similarity windows are token-based.** A candidate that stitches two distant sentences together is treated as fabricated even if both halves exist.
- **One annotator, no agreement rate yet** (the blind-pass procedure exists in the annotation guidelines).
- **The status rule's two-interview requirement** means the demo cannot show SUPPORTED or CONTRADICTED; this is intended, but it limits what a single-interview demo can illustrate.

## 7. Proposed future evaluation

1. ~~Build the 6–8 transcript synthetic set with ≥ 4 planted contradiction pairs and discounted statements~~ — done 16 December (8 transcripts, 7 pairs). Second labelling pass and agreement rate: pending.
2. Run extraction with a configured provider on the development half; report the raw pre-verifier misquote rate, precision/recall by type, and the error taxonomy; one revision cycle; then one run on the held-out half with before/after numbers.
3. Hand-audit every displayed finding for misinterpretation.
4. Feedback sessions (3–5 peers, written consent, IRB exemption first): plain AI summary vs. hypothesis view, order alternated; record each participant's proposed next question.
5. Hands-on trial of one existing tool with the same transcripts to test whether the hypothesis-first workflow can be reproduced there.

## 8. How to reproduce

```bash
npm test                                   # 103 tests: parser, verifier (17 + 29 cases), status rule, dataset integrity, scorer self-test
npm run eval -- --provider replay --tag mechanics            # pipeline mechanics, no model
npm run eval -- --split dev --tag run1_dev                   # requires ANTHROPIC_API_KEY; tune here
npm run eval -- --split held_out --tag run1_heldout          # report this; once per configuration
```
