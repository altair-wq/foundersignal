# Evaluation run run1_heldout

provider: anthropic · split: held_out · at: 2026-12-17T02:28:28.595Z

```
SCORES [anthropic / held_out / run1_heldout]  interviews: INT-05, INT-06, INT-07, INT-08
model findings 37: displayed 37 (VERIFIED) | review 0 (0 flagged meaning-risk) | unverified 0
  unverified quotes displayed: 0   target 0   | misquote rate (not VERIFIED): 0.00
  finding precision 0.54  target >= 0.8   | recall 0.65  target >= 0.7   (proposal rule: same type + span coverage >= 0.5; span-only: P 0.70 R 0.84)
  error buckets: quote altered -> review 0, quote altered -> unverified (close passage) 0, hallucinated (nothing similar) 0, mistyped 6, displayed but not in gold 11, gold missed 5
  classification accuracy 0.90 on 104 (finding x hypothesis)  target >= 0.8   | on gold-relevant only 0.95 on 21
  confusion (gold->model): CONTRADICTS->CONTRADICTS 2, CONTRADICTS->SUPPORTS 1, NOT_RELEVANT->CONTRADICTS 6, NOT_RELEVANT->NOT_RELEVANT 74, NOT_RELEVANT->SUPPORTS 3, SUPPORTS->SUPPORTS 18
  hypothesis status (model vs expected over scored interviews):
    H1: model MIXED        expected MIXED        ok
    H2: model MIXED        expected MIXED        ok
    H3: model MIXED        expected MIXED        ok
    H4: model MIXED        expected INSUFFICIENT MISMATCH
  planted contradictions surfaced: 1 / 3 scored (of 7 planted)   target >= 6 of 7 on the full set, >= 75% of the pairs scored
    C5 (H2): NOT surfaced  [supports side: ok; contradicts side: labelled SUPPORTS]
    C6 (H3): NOT surfaced  [supports side: ok; contradicts side: finding missing]
    C7 (H1): surfaced  [supports side: ok; contradicts side: ok]
  per interview: INT-05 3/7 gold found, 7 displayed, 0 review, 0 unverified; INT-06 5/7 gold found, 10 displayed, 0 review, 0 unverified; INT-07 5/8 gold found, 10 displayed, 0 review, 0 unverified; INT-08 7/9 gold found, 10 displayed, 0 review, 0 unverified
    INT-05: mistyped: problem!=past_behavior @F2, problem!=past_behavior @F6; missed: F1, F7; extra displayed: "When I stopped, the game just died for three months." / "Best decision I made all year."
    INT-06: mistyped: workaround!=past_behavior @F2, workaround!=past_behavior @F6; extra displayed: "I send three reminders and people still say maybe an hour be" / "If we're nine instead of fourteen it's more expensive each, " / "Reminders, maybe? I don't know, I haven't thought about it."
    INT-07: mistyped: workaround!=problem @F4; missed: F5, F8; extra displayed: "people react with a thumbs up, which means nothing, by the w" / "people pay me back the same night" / "I've never been owed money, like, maybe once someone forgot " / "I set an alarm for 8:58 on Mondays."
    INT-08: mistyped: problem!=past_behavior @F1; missed: F8; extra displayed: "It's, honestly, it's demoralizing, I'm about to stop." / "What I'd want is, like, people to just show up. You can't bu"
```
