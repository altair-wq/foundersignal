# FounderSignal — Architecture

## 1. Overview

FounderSignal is a Next.js (App Router, TypeScript, Tailwind CSS v4) single-user prototype. All domain logic lives in plain TypeScript modules under `src/lib/` with no framework dependencies, so it is unit-testable and runs identically in the browser and on the server. The UI is a thin layer over a small external store persisted to `localStorage`.

```
 .txt transcript ──▶ transcript.ts ──▶ Interview { turns[] with offsets }
                                             │
            reference-annotations.json ──▶ Finding[] (candidate quotes)      ┐
            (or manual entry / optional LLM)                                 │ proposes
                                             │                               ┘
                                             ▼
                                  verifier/verify.ts ──▶ VerificationResult  ┐ verifies
                                   (deterministic)        per finding        ┘ (no model)
                                             │
             Classification[] (manual / reference / optional LLM)
                                             │
                                             ▼
                                  hypothesis.ts ──▶ HypothesisAnalysis       ┐ founder
                                   (visible rule)   status + 3 columns       ┘ interprets
```

The principle throughout: **the AI proposes, deterministic code verifies, the founder interprets.**

## 2. Data models (`src/lib/types.ts`)

All models are Zod schemas; TypeScript types are inferred from them. Zod validates localStorage contents on load, the reference annotation file at module load, request bodies on the API routes and any model output.

| Model | Key fields | Notes |
|---|---|---|
| `Interview` | `id`, `title`, `context`, `source: sample \| upload`, `rawText`, `turns[]`, `interviewerLabels[]` | `rawText` is never modified; turns are substrings of it. |
| `Turn` | `id`, `index` (1-based), `speakerLabel`, `role: interviewer \| participant`, `text`, `start`, `end` | `start`/`end` are absolute offsets into `rawText`. |
| `Finding` | `id`, `interviewId`, `type`, `claim`, `quote`, `turnIndex`, `origin`, `note?` | `quote` is the *candidate* exactly as proposed. `origin` ∈ `reference_annotation`, `manual`, `ai` and is always displayed. |
| `VerificationResult` | `status`, `matchedTurnIndex`, `sourceSpan`, `similarityScore`, `warnings[]`, `explanation`, `matchKind` | Computed, never stored. `sourceSpan.text` is copied from the transcript, not reconstructed. |
| `Hypothesis` | `id`, `statement`, `origin: sample \| user`, `interpretation?`, `nextQuestion?` | Prepared texts are labelled as such in the UI. |
| `Classification` | `hypothesisId`, `findingId`, `relation`, `strength?`, `reasoning`, `origin` | `relation` ∈ `SUPPORTS`, `CONTRADICTS`, `NOT_RELEVANT`; `strength` ∈ `direct`, `indirect`, `partial` is a displayed qualifier and does not change the rule. |
| `ExtractionResponse` | `interviewId`, `findings[]` | Schema enforced on the optional LLM path. |

## 3. Transcript parsing (`src/lib/transcript.ts`)

- Input is plain text. A turn starts with a speaker label followed by a colon (`Mateo: …`). Labels may contain any Unicode letters. Lines without a label continue the previous turn. Text before the first label becomes an `Unlabelled` participant turn.
- Offsets are tracked while scanning so that `rawText.slice(turn.start, turn.end) === turn.text` always holds (asserted in tests, including `\r\n` input).
- Roles are derived from `interviewerLabels`. Defaults: labels matching `interviewer|moderator|researcher|founder|facilitator|host|i|q|int`, otherwise the first speaker. The user can toggle roles per label; `withInterviewerLabels()` re-derives turns without touching offsets.
- **Only participant turns are evidence.** The verifier enforces this (case 8), and the viewer labels interviewer turns "not evidence".

## 4. Verification pipeline (`src/lib/verifier/`)

Input `{ interview, candidateQuote, claimedTurnIndex }` → `VerificationResult`. Entirely deterministic; no randomness, no network, no model.

### 4.1 Normalisation (`normalize.ts`)
`normalizeWithMap()` lower-cases letters, maps curly quotes/apostrophes to straight ones and then drops all punctuation, turns dashes/slashes into spaces and collapses whitespace. Crucially it returns a **map from each normalised character to its offset in the original string**, so a match found in normalised space is reported as the **original passage** (curly apostrophes, capitals and all). The UI never displays the candidate text as if it were the source.

### 4.2 Decision procedure (`verify.ts`)

1. Strip surrounding quotation marks. Empty → `UNVERIFIED` (`EMPTY_QUOTE`). Fewer than three words → add `SHORT_QUOTE` warning.
2. If the claimed turn does not exist → add `INVALID_TURN` and continue searching the whole transcript.
3. **Claimed turn, exact or normalised match** (whole-word bounded):
   - participant turn → `VERIFIED` (with `NORMALIZED_MATCH` info when applicable), source span returned;
   - interviewer turn → `REVIEW` + `INTERVIEWER_SPEECH`.
4. **Elsewhere, exact or normalised match** → `REVIEW` + `WRONG_TURN` (correct location returned), `AMBIGUOUS_LOCATION` if it occurs in several turns, `INTERVIEWER_SPEECH` if the located turn is the interviewer's.
5. **Approximate match.** For every turn (claimed first), slide token windows of size *k−2…k+2* over the normalised turn and keep the window with the highest character similarity (`1 − Levenshtein / maxLen`). Then:
   - run `assessMeaningRisk()` on candidate vs. window tokens (number words/digits and negation tokens as multisets). If the best window is clean, repeat on the window widened by one token each side, because a removed negation ("I [don't] love doing that") can make the best-scoring window skip the negation; if the widened window reveals a risk, the widened passage is what gets displayed;
   - the match is *plausible* when similarity ≥ 0.90, **or** at most ⌈25 %⌉ of the words differ and similarity ≥ 0.60, **or** a number/negation differs and similarity ≥ 0.75;
   - plausible → `REVIEW` with `APPROXIMATE_MATCH`, plus `MEANING_RISK_NUMBER` / `MEANING_RISK_NEGATION`, `WRONG_TURN`, `INTERVIEWER_SPEECH` as applicable. **Approximate matches are never `VERIFIED`.**
   - otherwise → `UNVERIFIED` (`BELOW_THRESHOLD` if the closest passage was at least 0.60 similar).

### 4.3 What verification does *not* do
It establishes **provenance** only: the words exist, in that turn, said by the participant. It does not check that the claim attached to the quote is a fair reading, nor that the quote means what the hypothesis relationship says. The proposal's evaluation plan treats interpretation auditing as a separate, manual step.

### 4.4 Testing
`src/lib/__tests__/verifier.test.ts` covers the 17 constructed cases in `src/data/evaluation-cases.ts` (exact, case, whitespace, punctuation, changed number ×2, added negation ×2, removed negation, wrong turn, interviewer, fabricated ×2, ambiguous, invalid turn, empty, outer quotes) plus targeted behaviours (approximate never verified, span integrity, non-integer turn indexes, empty transcript, unknown interview). The same list drives the Evaluation page.

## 5. Evidence classification and status (`src/lib/hypothesis.ts`)

`analyzeHypothesis()` joins classifications with findings and verification results:

- Findings whose quotation is not `VERIFIED` go to an **excluded** list and are never counted.
- Verified findings are bucketed into supporting / contradicting / not relevant.
- Status rule (`computeStatus`), on **distinct interview IDs**:
  - `SUPPORTED`: ≥ 2 supporting interviews, 0 contradicting
  - `CONTRADICTED`: ≥ 2 contradicting interviews, 0 supporting
  - `MIXED`: ≥ 1 supporting and ≥ 1 contradicting
  - `INSUFFICIENT`: otherwise
- The rule is printed in the UI under "How the status is computed". Counts are shown as counts, never percentages.

For the sample, F1 and F2 support, F3 and F4 contradict, F5–F7 are not relevant, all from `int-001`, so the status is `MIXED` with one supporting and one contradicting interview (the same one).

## 6. State and persistence (`src/store/`)

A minimal external store (`workspace-store.ts`) consumed with `useSyncExternalStore`. The server snapshot is always the empty, un-hydrated state, so server and client markup match during hydration; the client snapshot is read lazily from `localStorage` (key `foundersignal.workspace.v1`) and validated with Zod. Actions are plain functions (`loadSample`, `resetDemo`, `addInterview`, `addFinding`, `addHypothesis`, `setClassification`, …). `useWorkspace()` derives `verificationById` by running the verifier over every finding on each change; the data is small, so this is cheap and guarantees statuses are never stale.

## 7. Source navigation

Evidence cards link to `/interviews/[id]?finding=F3`. The interview page resolves the finding's verification result, takes `sourceSpan.{turnIndex,start,end}`, renders a `<mark>` inside that turn, adds a ring to the turn and scrolls it into view. The verifier panel links with explicit `?turn=&start=&end=` offsets. If a finding has no located span (unverified), the claimed turn is scrolled to without a mark and the banner says so.

## 8. AI integration status (`src/lib/ai/`, `src/app/api/ai/`)

- `GET /api/ai/status` reports whether a provider is configured; the sidebar and pages read it.
- `POST /api/ai/extract` validates the posted interview with Zod, sends **participant turns only** to the provider, validates the structured response with Zod, runs every candidate through the verifier server-side and returns findings + verification. The client adds them with `origin: "ai"`.
- Provider adapter: `AnthropicProvider` using `@anthropic-ai/sdk` `messages.parse()` with `zodOutputFormat(ExtractionResponseSchema)`. Model from `FOUNDERSIGNAL_MODEL` (default `claude-opus-5-5`). Keys are read only on the server from `ANTHROPIC_API_KEY`.
- **Status: implemented but not verified.** No credentials were available during development, so no live call has been made. Without a key the route returns 503 and the UI stays in prepared demo mode. Classification and next-question generation are not implemented for the AI path (manual only).

## 9. Important design trade-offs

| Decision | Why | Cost |
|---|---|---|
| No database; `localStorage` | Single user, demo must run with zero setup | No multi-device, no history |
| Cache Components off in `next.config.ts` | Avoids prerender constraints irrelevant to a local prototype | None for this scope |
| Verification derived on every render, not stored | Statuses can never be stale or inconsistent with the transcript | Trivial CPU for small data |
| Character Levenshtein + explicit number/negation checks | Deterministic, explainable, matches the proposal's design | Misses subtler meaning changes (tense, hedges) |
| `REVIEW` for interviewer quotes rather than `UNVERIFIED` | The text is real; a person should see why it is rejected | Slightly larger review queue |
| Reference annotations in JSON, validated at load | Human-readable, diffable, honest about provenance | Must be re-indexed if the transcript changes |
| Manual classification UI for user hypotheses | Keeps the tracker functional without a model | More clicks than an AI pass |
| Hand-rolled UI primitives instead of a component library | Full control of readability for screen recording; no CLI setup | Fewer components available |
