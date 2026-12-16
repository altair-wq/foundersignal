# FounderSignal — Progress Log

Dates below are verified: the proposal is dated 23 October 2026; this implementation session took place on 16 November 2026. No other development history is claimed.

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
