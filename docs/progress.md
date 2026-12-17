# FounderSignal — Progress Log

Dates below are verified: the proposal is dated 23 October 2026; the first implementation session took place on 16 November 2026; the prototype was presented in class on 1 December 2026; the second implementation session took place on 16 December 2026. No other development history is claimed.

## 1. What existed before this work

- The **Nano Capstone proposal** (PDF, 22 pages) with the research questions, the four-stage pipeline design, the worked football example (findings F1–F7 and gold status MIXED for H1), the description of a Python quote-checking experiment (9 cases: 3 verified / 4 review / 2 unverified), the pre-stated evaluation targets and the WBS.
- **No code.** The working directory contained no FounderSignal project, no Next.js app, no Python verifier, no sample transcripts and no annotation files. The Python experiment described in the proposal was not available to reuse or re-run.
- **No API credentials** for any language-model provider in the environment.

## 2. What was implemented (16 November 2026)

New Next.js 16 / React 19 / TypeScript / Tailwind v4 application at the repository root:

**Data foundation**
- Zod schemas for Interview, Turn, Finding, VerificationResult, Hypothesis, Classification, ExtractionResponse (`src/lib/types.ts`).
- Transcript parser with exact character offsets, Unicode labels, continuation lines, CRLF, empty input (`src/lib/transcript.ts`).
- Fictional 32-turn sample transcript (`public/samples/interview-001-football.txt`, mirrored into `src/data/sample-interview-text.ts` by `scripts/sync-sample-transcript.mjs`).
- Reference annotation file with F1–F7, relationships, strength qualifiers, reasoning, ambiguity notes, gold status and the prepared next question (`src/data/reference-annotations.json`), validated with Zod at load.

**Core verifier**
- Normalisation with an offset map back to the original text; whole-word bounded exact and normalised matching; token-window approximate matching with character Levenshtein similarity; explicit number and negation checks including a widened-window check for removed negations; wrong-turn, ambiguous-location, interviewer-speech, invalid-turn, short and empty handling (`src/lib/verifier/`).
- 17 constructed evaluation cases shared by the tests and the Evaluation page.

**Hypothesis logic**
- `analyzeHypothesis()` with the visible status rule on distinct interviews, exclusion of unverified evidence, and explanation text.

**Application**
- Persistent sidebar navigation with mode indicator, description and Reset demo; mobile header.
- Overview, Interviews (list, load sample, .txt import by file or paste, speaker-role toggles), Interview detail (metadata, transcript viewer, source highlighting via `?finding=` or `?turn=&start=&end=`), Evidence Board (cards, status and type filters, interview filter, review queue, interactive verifier with three presets and add-to-board), Hypotheses (list, add, analysis with three columns, excluded section, status rule, prepared interpretation and next question, manual classification of unclassified findings), Evaluation (live verifier table, reference findings, targets, limitations).
- `localStorage`-backed external store with Zod-validated hydration.
- Optional AI path: `GET /api/ai/status`, `POST /api/ai/extract`, Anthropic adapter with structured output + Zod + server-side verification; disabled UI when no key is present.

**Quality**
- 49 Vitest tests; 3 Playwright browser tests covering the complete demo script, upload and malformed inputs with a console-error assertion; `npm run check` script.

**Documentation**
- README, `docs/architecture.md`, `docs/demo-script.md`, `docs/evaluation.md`, this file, `docs/professor-feedback.md`, `.env.example`.

## 3. What was actually tested

| Check | Command | Outcome |
|---|---|---|
| Typecheck | `npm run typecheck` | pass |
| Lint | `npm run lint` | pass |
| Unit/integration | `npm test` | 49 passed |
| Build | `npm run build` | pass |
| Browser e2e | `npm run test:e2e` | 3 passed, 0 console errors |
| Screenshots | `scripts/screenshots.mjs` | all screens reviewed at 1440×900 and 390×844 |

**Not tested:** the AI extraction call against a live provider (no credentials); behaviour on real, non-synthetic transcripts; Safari/Firefox (only Chrome was driven).

## 4. Technical difficulties and how they were resolved

1. **Vitest peer conflict** with `@types/node@20` → upgraded to `@types/node@22` (matches Node 22).
2. **Next.js 16 Cache Components** (`cacheComponents: true` in the scaffold) adds prerender constraints that bring nothing to a local prototype → disabled in `next.config.ts`; `useSearchParams` is wrapped in `Suspense` where used.
3. **Hydration and lint rules.** Reading `localStorage` in an effect would trip the React Compiler lint rule and cause flicker → implemented a small external store consumed with `useSyncExternalStore`, with an empty server snapshot.
4. **Removed-negation detection.** The best-similarity window for "I love doing that" is "love doing that", which skips the source's "don't" entirely → the verifier re-checks meaning risk on the window widened by one token and displays the widened passage. Caught by test design before the UI existed.
5. **Multi-word negation edit (found by the browser test).** "showed up" → "did not show up" is three token edits with 0.83 similarity, below both near-match rules, so it came back UNVERIFIED instead of REVIEW → added a third plausibility rule: a number/negation difference with similarity ≥ 0.75 goes to REVIEW. New case E07b.
6. **Unicode speaker labels (found by the browser test).** "Lucía:" was not recognised as a label by an ASCII-only regex, so the line became a continuation of the interviewer's turn → switched to `\p{L}` classes with the `u` flag; new parser test.
7. **Stray lockfile in the parent folder** confused Turbopack's root inference → pinned `turbopack.root`.
8. **No PDF text tooling installed** for reading the proposal → extracted the text with macOS PDFKit via JXA.

## 5. Decisions and trade-offs

- **Prepared demo mode over simulated AI.** With no credentials, the honest option was manual annotations passed through the real verifier, labelled as such everywhere, rather than an "analysing…" animation.
- **REVIEW (not UNVERIFIED) for interviewer quotes and wrong turns.** The text is real; a human should see where it is and why it is rejected.
- **Curly apostrophes in the transcript, straight ones in annotations.** This is realistic (exports vs. typing) and exercises the normalised-match path honestly: F5–F7 verify but show the original passage.
- **Turn indices re-numbered** from the proposal's table (1/3/5/7/9/11) to the final transcript's 1-based turns (6/6/10/10/20/24/16). Documented in the annotation file.
- **Manual classification UI** for user hypotheses instead of pretending model classification exists.
- **Default model for the optional adapter** set to `claude-opus-5-5`, overridable with `FOUNDERSIGNAL_MODEL`; no `fallbacks` or thinking configuration added because the path is untested.
- **Hand-rolled UI primitives** rather than a component library to keep the recording crisp and setup minimal.

## 6. Scope changes relative to the proposal

- Proposal planned SQLite; the demo uses `localStorage` (single user, zero setup). SQLite remains an option for the full capstone.
- Proposal planned two transcripts for the vertical slice by 19 November; the demo ships one, plus the upload path to add more.
- Proposal planned a second provider as a hedge; only one adapter exists, behind an interface, and it is untested.
- Proposal's 9-case Python experiment is replaced, not reproduced, by 17 TypeScript cases.

## 7. What remains planned

- Run the extraction pipeline with credentials and record the raw alteration rate.
- 6–8 synthetic transcripts with ≥ 4 planted contradiction pairs; cross-interview view; second labelling pass.
- Review-queue decisions (accept with justification / reject) stored as founder decisions.
- Model-assisted classification and next-question generation with the same verify-before-display discipline.
- Feedback sessions comparing plain summary vs. hypothesis view (after IRB determination).
- Hands-on comparison with one existing tool.

## 8. AI-assisted development disclosure

The code and documentation in this repository were produced with AI-assisted coding (Claude Code) under the author's direction, from the proposal's design. The fictional transcript, annotations and all narrative claims were reviewed for accuracy against the actual behaviour of the code. No real interview data was used.

---

## 9. Second implementation session (16 December 2026)

### 9.1 Starting state

The repository as presented on 1 December: one git commit (the Create-Next-App scaffold) with every project file uncommitted. First action: commit that state unchanged as the baseline (`Prototype as built 16 Nov and presented 1 Dec 2026`), so every later change is attributable. On a clean install (Node 22.24, Linux) the baseline passed typecheck, lint and 49 unit tests; the browser tests were not re-run (no Chrome in that environment).

Between 1 and 16 December the capstone work outside the repository produced the evaluation set and a Python verifier benchmark; the benchmark found false acceptances in the Python verifier, which prompted running it against this implementation.

### 9.2 What was implemented

| Work product | Where | Status |
|---|---|---|
| Evaluation set: 8 transcripts, 60 gold findings, 4 hypotheses, 7 planted pairs, dev / held-out split, annotation guidelines | `data/evaluation/` | done; labels AI-drafted, audit pending |
| Verifier benchmark, 29 cases in 12 categories, implementation-neutral JSON | `data/evaluation/verifier-benchmark.json`, `src/lib/eval/benchmark.ts`, test, Evaluation page | done; 29/29 after fixes |
| Verifier fixes: decimal/thousands separators kept, NFD→NFC composition with intact source spans, interviewer echo resolved to the participant's turn | `src/lib/verifier/normalize.ts`, `verify.ts` | done; all 17 earlier cases still pass |
| Dataset loader and integrity test (every gold quote verifies exactly; statuses follow the rule; pairs consistent) | `src/lib/eval/dataset.ts`, `eval-dataset.test.ts` | done |
| Scorer for the proposal's metrics + error buckets, with a self-test (gold → 1.0, damaged copy → drops) | `src/lib/eval/score.ts`, `eval-score.test.ts` | done |
| Model-assisted classification with the verify-first rule: adapter + `POST /api/ai/classify` | `src/lib/ai/classify.ts`, `src/app/api/ai/classify/route.ts` | implemented; not exercised against a live provider in this session (no credentials) |
| Reproducible pipeline `npm run eval` (extract → verify → classify → status → scores; replay mode; resume; usage log) | `scripts/run-evaluation.ts` | done; replay mode exercised end to end; live mode pending credentials |
| Token usage exposed by both adapters, model override via `FOUNDERSIGNAL_MODEL` or `--model` | `src/lib/ai/provider.ts` | done |
| Docs: evaluation (definitions, benchmark before/after, run table), README, `.env.example`, this log | `docs/`, `README.md` | done |

### 9.3 What was actually tested (16 December, Linux VM, Node 22.24, clean `npm ci`)

| Check | Command | Outcome |
|---|---|---|
| Typecheck | `npm run typecheck` | pass |
| Lint | `npm run lint` | pass |
| Unit/integration | `npm test` | **103 passed** (6 files): 49 earlier + 32 benchmark + 19 dataset + 3 scorer |
| Benchmark against the 1 Dec verifier | same test on the baseline files | 25/29, 2 false acceptances (recorded in `docs/evaluation.md` 4.5) |
| Pipeline mechanics | `npm run eval -- --provider replay --split held_out` | runs end to end; 1.0 on gold as expected |
| Production build | `npm run build` | **not completed in the VM**: `next/font` cannot fetch Google Fonts behind the allow-listed proxy; to be re-run on the author's machine |
| Browser e2e | `npm run test:e2e` | not re-run (no Chrome in the VM); the Evaluation page kept the `17 of 17` heading the test asserts |
| Live model calls | `npm run eval -- --split dev` | **not run**: no credentials in this session |

### 9.4 Difficulties and decisions

1. **Platform-specific `node_modules`.** The repository's `node_modules` were installed on macOS arm64; the Linux VM could not load Rolldown's native binding. Decision: clean `npm ci` in a separate copy for testing, never touching the macOS install.
2. **Benchmark semantics across implementations.** The Python verifier verifies a mis-attributed quote with a `turn-corrected` flag; the TypeScript one sends it to REVIEW by design (a human should see the attribution error). The benchmark gained a `located` expectation (verified-or-review plus the flag) so both behaviours pass and the flag is what is asserted. Ambiguity flags were made optional when the stated turn is one of the occurrences.
3. **Turn numbering.** The evaluation set was authored with zero-based line indices; the app numbers turns from 1. The repository copy of the data uses the app's convention throughout (documented in `data/evaluation/README.md`), and the integrity test guards it.
4. **Keeping the demo honest.** Replay mode replays the gold through the real verifier, classifier interface and scorer so the mechanics can be shown without a key; it prints a banner and its tag is never reported as a result.
5. **Contradiction target.** The proposal said 3 of 4. With 7 planted pairs the target is expressed as ≥ 75% of the pairs scored (6 of 7 on the full set), recorded in `hypotheses.json` before any model run.
6. **H3 changed from supported to mixed in the expected statuses** when INT-07 (pays upfront, always repaid the same night) was added on 16 December. The labels decide the status, not the other way round; this is recorded rather than adjusted.

### 9.5 What remains

- Run `npm run eval` with credentials: development half, one prompt revision, held-out half; fill `docs/evaluation.md` 4.6 and hand-audit the displayed findings for misinterpretation.
- Audit the AI-drafted labels (change count, or blind pass with agreement rate) and set the `audit` block in each gold file.
- Wire `POST /api/ai/classify` into the Hypothesis Tracker UI (currently manual classification only) if time allows; the evaluation does not depend on it.
- Re-run `npm run build` and `npm run test:e2e` on the author's machine after `npm install` (adds `tsx`).
- Feedback sessions: conditional on the IRB determination.

---

## 10. Final checks (17 December 2026)

- **Full check on the author's machine (macOS):** `npm run check` (typecheck, lint, 103 unit tests, production build) and `npm run test:e2e` (3 browser tests) all pass. The browser tests now start their own server with an empty `ANTHROPIC_API_KEY`, so they always run in prepared demo mode and never call the model API.
- **Independent quotation check:** `python3 scripts/independent_quote_check.py` re-checks every quotation the model proposed in the six saved half-runs with a plain substring test that shares no code with the verifier: 216 checked, 215 exact substrings of the cited participant turn, 1 differing only in letter case, 0 not found.
- **Interval estimates:** `python3 scripts/recall_posterior.py` (numpy + scipy.stats) gives Beta-Binomial 95% intervals for the pooled rates and the posterior probability that each proposal target is met.
- **Provenance wording corrected:** the demo's reference findings were generated with an AI model while the app was being built and are loaded from a data file. Earlier wording in the app and docs ("written by hand", then "reviewed by the author") claimed more than the record supports and was replaced.
- **Benchmark history stated precisely** in `docs/evaluation.md` 4.5: five expectations were loosened on 16 December to be implementation-neutral; false-acceptance counts are unaffected.
