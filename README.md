# FounderSignal

**An AI Customer Discovery Copilot for Early-Stage Founders**
CP191 Capstone Seminar, Minerva University · Fall 2026 Nano Capstone · Altair Adilkhan

FounderSignal turns customer-interview transcripts into **source-linked evidence organised around explicit business assumptions**. The AI proposes findings, deterministic code verifies that every displayed quotation really appears in the transcript, and the founder reads the evidence for and against each hypothesis and makes the call.

> This is a single-user research prototype built for a Nano Capstone demonstration. The demo uses one **fictional** interview with **annotations prepared in advance with an AI model**; the evaluation pipeline uses eight fictional interviews with AI-drafted reference labels that have not been independently audited. It does not validate startup ideas and does not replace the founder's judgment. See [Current limitations](#current-limitations).

---

## Intended user

An early-stage founder (or student founder) who has run a handful of customer-discovery interviews and must decide what to investigate next. They need to see, per assumption, what supports it, what contradicts it, what is irrelevant, and what to ask in the next interview, with every quotation one click from its source passage.

## Problem

After several interviews a founder has long transcripts, compliments, real problems, contradictions, workarounds and hypothetical promises. It is hard to separate what customers *did* from what they *said they might do*. Founders selectively remember encouraging feedback, and plain AI summaries paraphrase, misattribute and hide uncertainty. Decisions end up resting on unverified impressions.

## Features

| Area | What works today |
|---|---|
| **Interview Repository** | Load the fictional sample interview; import `.txt` transcripts (file or paste); transcripts split into numbered speaker turns with stable character offsets; toggle which speaker labels are interviewers; interviewer turns are never treated as evidence. |
| **Transcript viewer with source navigation** | Clicking any source link navigates to the right interview, scrolls to the right turn and highlights the exact original passage. |
| **Evidence Board** | Finding cards separate *what the customer said* (original passage), *what the system inferred* (claim), the finding type (problem / workaround / past behaviour / discounted) and the **verification status**. Filters by status and type. A separate **review queue** holds anything not verified. |
| **Quote verifier (core engine)** | Deterministic, model-free provenance check with statuses `VERIFIED` / `REVIEW` / `UNVERIFIED`. Handles exact and normalised matches, approximate matches (≥ 0.90 similarity → review, never auto-accepted), changed numbers and added/removed negations (meaning-risk warnings), wrong-turn attribution, interviewer speech, fabricated quotes, invalid turns and empty input. |
| **Interactive verification panel** | Pick a turn, type a candidate quotation, press *Verify quote*; results recompute live as you edit. Three presets (exact → VERIFIED, changed number → REVIEW, fabricated → UNVERIFIED) are computed by the real verifier, not hard-coded. Any result can be added to the board as a manual finding. |
| **Hypothesis Tracker** | Sample assumption *"Students struggle mainly because football pitches are hard to book."* with supporting, contradicting and not-relevant columns, a visible status rule (`SUPPORTED` / `CONTRADICTED` / `MIXED` / `INSUFFICIENT`), distinct-interview counts, a prepared interpretation and a prepared next-interview question. Add your own hypotheses and classify verified findings manually. Unverified quotations are shown as excluded and never counted. |
| **Evaluation page** | Live run of 17 constructed verifier cases on the sample interview plus the 29-case constructed benchmark (`data/evaluation/verifier-benchmark.json`), the reference annotations through the verifier, the proposal's pre-stated targets, limitations and next steps. |
| **Optional AI extraction and classification** | Modular server-side adapters (Anthropic Messages API, structured output validated with Zod, then local verification): `POST /api/ai/extract` proposes findings, `POST /api/ai/classify` labels **verified** findings against hypotheses with a reason and a non-leading next question. Both activate only when `ANTHROPIC_API_KEY` is set. |
| **Evaluation pipeline** | `npm run eval` runs transcript → extraction → verification → classification → status rule → scores on the labelled set (`data/evaluation/`, 8 interviews, 60 findings, 4 hypotheses, 7 planted contradiction pairs, dev / held-out split) and writes `results/eval/<tag>/report.md`. A `--provider replay` mode exercises the mechanics without a model and is labelled as such. |
| **Persistence / reset** | Workspace state lives in `localStorage`; *Reset demo* clears it. No database, no accounts. |

## Installation

Requirements: Node.js 22 (tested with 22.16 and 22.24), npm 10.

```bash
git clone <this repository> foundersignal
cd foundersignal
npm install
```

## How to run locally

```bash
npm run dev        # http://localhost:3000
```

Production build:

```bash
npm run build
npm start          # http://localhost:3000
```

Quality checks (what was actually run; see `docs/progress.md` for results):

```bash
npm run typecheck  # tsc --noEmit
npm run lint       # eslint .
npm test           # vitest (unit + integration of lib and data)
npm run build      # next build
npm run test:e2e   # playwright, uses the installed Google Chrome, builds and starts on port 3100
npm run check      # typecheck + lint + test + build
```

## Running the evaluation (WP5)

```bash
cp .env.example .env.local            # set ANTHROPIC_API_KEY (and optionally FOUNDERSIGNAL_MODEL)
npm run eval -- --provider replay --tag mechanics        # no model: gold replayed through the pipeline, mechanics only
npm run eval -- --split dev --tag run1_dev               # real model, development half: tune prompts looking at this
npm run eval -- --split held_out --tag run1_heldout      # real model, held-out half: the reported numbers (run once per configuration)
npm run eval -- --split all --tag run1 --resume          # reuse saved extractions; add --only INT-01 to limit
```

Outputs per run: `results/eval/<tag>/extraction/*.json` (raw model output + token usage), `classification/*.json`, `scores.json`, `report.md`. Every model call is appended to `results/eval/usage_log.jsonl`. Metrics are defined in `docs/evaluation.md`; the scorer's own self-test (`eval-score.test.ts`) reads 1.0 on gold and drops on a deliberately damaged copy. Labels in `data/evaluation/gold/` were AI-drafted and are gold only after the author's audit (`audit` block in each file).

### Checking the saved results without a model

```bash
npm run rescore -- --runs run3_dev,run3_heldout --tag run3_pooled   # re-score saved outputs
python3 scripts/independent_quote_check.py                         # 216 quotations: exact substring of the cited participant turn?
python3 scripts/recall_posterior.py                                # interval estimates for precision, recall, labels, pairs
```

## Demo mode explanation

With no API key configured the sidebar shows **Prepared demo mode** and the app states:

> Demonstration uses sample findings prepared in advance with an AI model. Source verification runs locally.

Concretely:

- The sample interview (`public/samples/interview-001-football.txt`) is fictional and was written by the author.
- The seven findings F1–F7 and their hypothesis relationships come from `src/data/reference-annotations.json`, a reference annotation file prepared in advance with an AI model, outside the app. Cards are labelled **Reference annotation**.
- Every one of those findings is passed through the real verifier at load time; the statuses you see are computed, not stored.
- The interpretation and the suggested next question for the sample hypothesis are labelled **Prepared**.
- No "analysing…" animation is shown anywhere, because no analysis is happening.

To enable real extraction, copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY`. The *AI extraction* button on an interview page then becomes active. Extracted findings are labelled **AI-extracted** and are still verified locally before display. This path is implemented but was **not tested with a live key** during this work.

## Project layout

```
src/lib/types.ts            Zod schemas and TypeScript types (Interview, Turn, Finding, Hypothesis, …)
src/lib/transcript.ts       Transcript → speaker turns with character offsets
src/lib/verifier/           Deterministic quote verifier (normalize, similarity, meaning-risk, verify)
src/lib/hypothesis.ts       Status rule and per-hypothesis analysis
src/lib/ai/                 Optional provider adapters (Anthropic): extraction, classification, status
src/lib/eval/               Dataset loader, benchmark runner, scorer (precision/recall, labels, status, contradictions)
src/data/                   Sample transcript, reference annotations, verifier presets, evaluation cases
data/evaluation/            8 fictional transcripts, gold labels, hypotheses + planted pairs, verifier benchmark, annotation guidelines
scripts/run-evaluation.ts   npm run eval: the reproducible evaluation pipeline
scripts/score-saved.ts      npm run rescore: re-score saved outputs without calling a model
scripts/independent_quote_check.py   plain-Python substring check of every model quotation (no shared code with the verifier)
scripts/recall_posterior.py          Beta-Binomial intervals for the reported rates (numpy + scipy.stats)
results/eval/               Evaluation runs (raw outputs, scores, reports, token usage)
src/store/                  localStorage-backed workspace store + hooks
src/components/             UI (layout, interviews, evidence, hypotheses, evaluation)
src/app/                    Next.js App Router pages and API routes
src/lib/__tests__/          Vitest unit tests
e2e/                        Playwright end-to-end tests
docs/                       Architecture, demo script, evaluation, progress, professor feedback
public/samples/             The fictional sample transcript as .txt
```

## Current limitations

- **Fictional interviews.** The demo shows one synthetic transcript written by the author; the evaluation set adds seven drafted with an AI assistant. Synthetic dialogue is cleaner than real speech, contradictions are planted, and wording may resemble the extraction categories, so the numbers describe error types, not real-world reliability.
- **Demo findings are manual annotations.** No language model produced any finding, classification or question shown in the demo. Model output exists only in `results/eval/` runs, which say which model produced them.
- **Reference labels were AI-drafted** and count as gold only after the author's audit; the audit status is recorded in each gold file.
- **Verification checks provenance only.** A correctly quoted passage can still be misinterpreted. The claim attached to a quote is a separate judgment and is not verified.
- **Meaning-risk detection is narrow.** Numbers and negations are checked explicitly; tense changes, hedges, dropped qualifiers and pronoun swaps are not.
- **The status rule needs two interviews** to reach `SUPPORTED` or `CONTRADICTED`. With one interview only `MIXED` and `INSUFFICIENT` are reachable, by design.
- **Single user, local storage.** No accounts, no server-side persistence, no collaboration, no audio transcription.
- **No competitor baseline has been tested.** Differences from Dovetail, Looppanel and Condens are argued from their public documentation only (`docs/professor-feedback.md`).

## Documentation

- `docs/architecture.md` — technical architecture, data models, verification pipeline, trade-offs
- `docs/demo-script.md` — the exact walkthrough for the CP191 video
- `docs/evaluation.md` — research questions, methodology, actual results, targets, limitations
- `docs/progress.md` — what existed before, what was built, what was tested, what remains
- `docs/professor-feedback.md` — how the proposal feedback is addressed

## Academic integrity and AI disclosure

This codebase was produced with AI-assisted coding (Claude Code) under the author's direction for the CP191 Nano Capstone, following the project proposal of 23 October 2026. All interview data is fictional. No confidential interviews or venture-firm documents were used. Statements about implementation status in this README and in `docs/` describe what was actually built and tested.
