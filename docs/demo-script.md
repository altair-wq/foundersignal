# FounderSignal — Demo Script (CP191 Nano Capstone video)

Target length: 6–8 minutes. Everything below works offline, without an API key, with no developer intervention. Start from a clean browser profile or press **Reset demo** first so the sequence is reproducible.

## Before recording

```bash
cd foundersignal
npm install          # first time only
npm run build && npm start      # http://localhost:3000  (or: npm run dev)
```

Open `http://localhost:3000` at a window width of about 1440 px. Zoom the browser to 110–125 % if the recording is 1080p; the UI is designed to stay readable.

Checklist: sidebar shows **Prepared demo mode**; Overview shows `Interviews 0` (or press Reset demo in the sidebar footer and confirm).

---

## STEP 1 — Launch (Overview)

**Show:** the Overview page.

**Say:** "FounderSignal helps a founder turn customer-interview transcripts into evidence they can check, organised around the assumptions they are actually testing. Three rules: the AI proposes findings, deterministic code verifies every quotation against the transcript, and the founder interprets. It does not validate ideas. Today it runs in prepared demo mode: the findings were annotated by hand, and the verification you will see is real code running in the browser."

Point at the blue "Prepared demo mode" callout and the sentence *Demonstration uses prepared sample findings (AI-drafted, author-reviewed). Source verification runs locally.*

## STEP 2 — Load Sample Interview

**Click:** **Load sample interview** (top right).

**Expected:** the stat tiles update to 1 interview, 7 findings, 7 verified quotations, 1 hypothesis.

**Say:** "This is a fictional interview I wrote: Mateo, a student in Buenos Aires who organises a weekly five-a-side game."

## STEP 3 — Open the transcript

**Click:** sidebar **Interviews** → **Open transcript** on `int-001`.

**Expected:** header with ID, context, 32 speaker turns, 16 participant turns; numbered turns below, interviewer turns greyed and tagged "not evidence".

**Say:** "Every turn is numbered and stored with exact character offsets. Only participant turns count as customer evidence. Interviewer questions never do."

Scroll briefly past turns 5–10.

## STEP 4 — Evidence Board

**Click:** sidebar **Evidence Board**.

**Expected:** seven cards, all **Verified**; the review queue says "Nothing needs review".

**Say:** "Each card separates three things: what the customer said, in the original words; what the system inferred, the one-line claim; and whether the quotation is verified." Point at a **Problem** (F1), the **Workaround** (F7), the **Past behaviour** (F4) and the **Discounted** card (F6): "F6 is the compliment: 'that sounds great, I'd definitely use it'. The Mom Test says that is weak evidence, so it is labelled discounted, not treated as demand."

Optionally click the **Needs review** filter (empty state), then **All findings**.

## STEP 5 — View Source

**Click:** on F3, **View source · turn 10**.

**Expected:** navigates to the transcript, scrolls to turn 10, highlights *The booking is annoying but the dropping out is what actually kills games* in yellow with a blue banner showing the finding, its status and a "Back to Evidence Board" button.

**Say:** "Every quotation is one click from its passage. Trust is checked, not assumed."

## STEP 6 — Verify an exact quotation

**Click:** **Back to Evidence Board** → **Verify a quotation** (top right) → preset **A. Exact quotation**.

**Expected:** **Verified**, "Preset expected Verified · verifier agrees", similarity 1.00, located in turn 10, original passage shown.

**Say:** "This panel runs the same verifier that checked every card. Nothing here is hard-coded; the status is computed when you press the button, and recomputed as you type."

## STEP 7 — Change one meaningful detail

**Type:** in the quotation box, change `four` to `fourteen` (or click preset **B**).

**Expected:** status flips to **Needs review**, warnings `APPROXIMATE_MATCH` (similarity 0.91) and `MEANING_RISK_NUMBER: candidate has [14] where the source has [4]`.

**Say:** "Ninety-one percent character similarity, and the meaning is different. A fuzzy matcher would accept this. FounderSignal never accepts an approximate match automatically, and it flags numbers and negations explicitly."

Optional: change the text to `only four people did not show up, so we cancelled` → **Needs review** with `MEANING_RISK_NEGATION`.

## STEP 8 — Fabricated quotation

**Click:** preset **C. Fabricated quotation**.

**Expected:** **Unverified**, no source passage, explanation "could not be credibly located … must not be used as evidence".

Optional (shows the review queue working): click **Add** → "Added as M1" → scroll down: M1 sits in the **Review queue**, not among the verified cards.

## STEP 9 — Hypothesis Tracker

**Click:** sidebar **Hypotheses** → `H1` is selected.

**Expected:** the assumption *"Students struggle mainly because football pitches are hard to book."* with the badge **Mixed evidence**.

## STEP 10 — Supporting and contradicting side by side

**Show:** the three columns. Supporting: F1, F2 (indirect). Contradicting: F3, F4 (partial). Not relevant: F5, F6, F7.

**Say:** "F1 says they spent ages finding a pitch. Two turns later F3 says the booking is annoying but the dropping out is what actually kills games. A plain summary would list both facts. Only a hypothesis-first view shows they pull in opposite directions. Each label carries a one-sentence reason, and the qualifiers 'indirect' and 'partial' are visible, so the founder can disagree."

## STEP 11 — MIXED interpretation

**Show:** the counts (1 interview supporting, 1 contradicting, the note that both come from the same interview), the amber interpretation box, and expand **How the status is computed**.

**Say:** "The status is an operational label from a stated rule, not a verdict. With one fictional respondent the honest answer is: mixed. Finding a pitch is inconvenient, but dropouts may be the more consequential cause of cancelled games. This says nothing about the market."

## STEP 12 — Next interview question

**Show:** the card *Suggested next interview question*, labelled **Prepared example question**.

**Say:** "'Can you walk me through the last time a game was cancelled, from arranging the pitch to finding enough players?' It asks for a concrete past event covering both candidate causes, instead of asking whether they would use an app."

## STEP 13 — Limitations and evaluation

**Click:** sidebar **Evaluation**.

**Show:** the historical-result callout, the 17-case table (all computed live), the targets table with "Not measured", and the limitations card.

**Say:** "What is tested: the verifier, on hand-written candidates, 17 of 17 cases. What is not: any language model. The proposal's targets for extraction precision, recall, contradiction detection and classification accuracy have not been measured, and one synthetic interview cannot measure them. That is the work of the full capstone evaluation."

---

## Backup procedure

- The demo has no network dependency after `npm install`. If `npm start` fails, `npm run dev` serves the same app.
- If state looks wrong, use **Reset demo** (sidebar footer or Overview) and reload the sample.
- The optional AI extraction button is disabled without an API key; do not demonstrate it. If a key is configured and the call fails, the UI shows the error text and the prepared data is unaffected.
- All expected statuses in this script are asserted by `npm test` and `npm run test:e2e`; run them before recording.
