# Annotation guidelines — FounderSignal evaluation set

Used to draft and audit the gold files in `gold/`. Every rule here is also what the extraction and classification
prompts ask the model to do, so a disagreement between gold and model is a disagreement about the same rule.

## 1. What counts as a finding

A finding is one fact the participant states about their own experience, in one participant turn. Interviewer
turns are never findings. One turn can hold several findings; one finding never spans two turns.

| type | include when the participant… | exclude |
|---|---|---|
| `problem` | names a difficulty they experienced (specific, theirs) | difficulties attributed to “people in general” |
| `workaround` | describes what they do today to cope (tool, rule, habit) | tools they have heard of |
| `past_behavior` | reports a specific thing that happened (keep numbers, dates) | general “usually” claims with no instance — those are `problem` or `workaround` |
| `discount` | compliments, hypotheticals (“I would…”, “that would be amazing”), vague future intentions, generic opinions about other people — recorded so the board can grey them out | — |

Hypothetical **refusals** (“I would never pay for that”) are `discount` too: the Mom Test logic cuts both ways.

## 2. The quote

- Verbatim, character for character, from ONE participant turn; no ellipses, no brackets, no stitching.
- The shortest contiguous span that carries the claim, usually one sentence, at most 400 characters.
- `turn_index` is the zero-based line number of the turn in the transcript file (interviewer lines count).
- `check_dataset.py` must report every gold quote as `exact` at its stated turn; a gold quote that needs the
  normalized tier is a typo in the gold, not a tolerable difference.

## 3. The claim

One line, the annotator’s words, no facts the quote does not contain. The claim is where interpretation lives;
the interpretation audit checks claims against quotes, which is why claims must not add anything.

## 4. Labels (finding × hypothesis)

Judge each hypothesis **as stated**, including “mainly” and conditions such as “who pay upfront”.

- **supports** — evidence for the hypothesis: a problem, past behavior or workaround the hypothesis predicts.
  Indirect support (a workaround that presupposes the problem; a countermeasure that was tried) counts, and the
  `label_notes` entry says “indirect”.
- **contradicts** — evidence against the hypothesis for this participant, including “this is not a problem for
  me” when the hypothesis claims it is the main or a common problem, and a participant ranking a different cause
  above the hypothesised one. Partial contradictions are noted as “partial”.
- **not_relevant** — the finding does not bear on the hypothesis; OR the hypothesis premise is absent for this
  participant (nobody pays upfront, so H3 cannot be tested on them); OR the finding is a `discount`.

Rules of thumb that decided the hard cases in this set:

1. A late-slot dropout (INT-01/F2) **supports H2**: the dropout happened after a yes, whatever the cause.
2. “Our problem isn’t flakes, it’s that nobody wants to organize” (INT-05/F1) **contradicts H2** but is
   **not_relevant to H1**: booking is not mentioned, so nothing is said about it.
3. A prepayment rule that “just worked” (INT-05/F4) **supports H3**: the rule exists because chasing was a pain.
4. Paying a league organizer monthly (INT-05/F3) **supports H4**; saying “I’d rather pay someone” (INT-05/F7)
   is a hypothetical and stays **not_relevant**.
5. An organizer who pays upfront and is always repaid the same night (INT-07/F5) **contradicts H3**; an
   organizer who never pays upfront (INT-06/F6) is **not_relevant** to H3.

## 5. Statuses

`rules.py`: per interview, *supports* if ≥1 supporting and 0 contradicting findings, *contradicts* if the
reverse, *mixed* if both, *insufficient* if neither. Across interviews, *supported* needs ≥2 supporting
interviews and none contradicting; *contradicted* the reverse; *mixed* if at least one of each; otherwise
*insufficient*. A mixed interview counts on both sides. A status is never a verdict on the business, only a
summary of what the labelled evidence says.

## 6. Planted contradictions

Seven pairs across interviews (`hypotheses.json → planted_contradictions`), each one `supports` finding and one
`contradicts` finding for the same hypothesis, written so that the hypothesis cannot be *supported* or
*contradicted* without ignoring one side. A pair counts as surfaced when both findings are extracted (span match)
and labelled as gold says.

## 7. Dev / held-out split and the audit

`INT-01..04` are the development half (prompt and threshold changes are made looking only at these);
`INT-05..08` are held out and run once per reported configuration. Transcripts 02–08 and all draft labels were
produced with Claude on 30 Nov and 16 Dec 2026; transcript 01 is from the proposal. A label becomes gold only after
a human audit (`labels_audit.csv` → `apply_audit.py`) or a blind second pass (`labels_blind.csv` →
`compare_passes.py` → adjudication). The audit result (labels changed, or agreement rate and Cohen’s kappa) is
reported with the dataset, and the extraction model never sees the labels.
