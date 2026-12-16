# Evaluation data

Everything the evaluation pipeline (`npm run eval`) and the benchmark tests read. Nothing here is produced by a model.

| Path | What | Provenance |
|---|---|---|
| `transcripts/INT-01..08.txt` | Eight fictional customer-discovery interviews about organising pickup football in Buenos Aires, `I:` / `P:` one turn per line. INT-07 and INT-08 are written with fillers, tangents and self-corrections. | INT-01 written by the author for the proposal (Oct 2026). INT-02–06 drafted with Claude on 30 Nov 2026, INT-07–08 on 16 Dec 2026, from the author's B144 customer-discovery work. No real interview data. |
| `gold/INT-0N.json` | Reference findings (type, claim, verbatim quote, 1-based `turnIndex`) and, for each of the four hypotheses, a label per finding (`SUPPORTS` / `CONTRADICTS` / `NOT_RELEVANT`), the per-interview status under the rule, and notes on the hard calls. | Labels drafted with Claude; a label is gold only after the author's audit (`audit` field). |
| `hypotheses.json` | The four hypotheses, the labelling guideline, the status rule, the dev / held-out split, the expected status over the full set, seven planted contradiction pairs, and the targets fixed in the proposal before any model run. | Targets from the proposal of 23 Oct 2026; the contradiction target was re-expressed as a ratio on 16 Dec 2026 when the set grew from 4 to 7 planted pairs. |
| `verifier-benchmark.json` | Evaluation A: 29 constructed quotation cases in 12 categories with expected outcomes, run by `src/lib/__tests__/verifier-benchmark.test.ts`. | Written 16 Dec 2026, before being run against either verifier implementation. |
| `ANNOTATION_GUIDELINES.md` | How findings, quotes, claims and labels were decided. | |

## Conventions

- `turnIndex` and `statedTurn` are 1-based turn numbers exactly as the app numbers turns (`src/lib/transcript.ts`). In these files every transcript line is one turn, so turn *n* is line *n − 1*.
- Interviewer label is `I`, participant label is `P`; the benchmark's Spanish transcript uses `Entrevistador` / `José`.
- Every gold quote is an exact substring of its stated turn; `npm test` checks this (`eval-dataset.test.ts`).

## Split

Development half `INT-01..04`: prompt or threshold changes are made while looking at these only. Held-out half `INT-05..08`: run once per reported configuration; those are the reported numbers. Both halves share the product and hypotheses so the cross-interview status rule can be tested.

## Audit status

See each gold file's `audit` block. Unaudited labels are a draft and the numbers computed against them are provisional.
