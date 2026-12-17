# Evaluation run run2_heldout

provider: anthropic · split: held_out · at: 2026-12-17T02:40:39.902Z

```
SCORES [anthropic / held_out / run2_heldout]  interviews: INT-05, INT-06, INT-07, INT-08
model findings 39: displayed 39 (VERIFIED) | review 0 (0 flagged meaning-risk) | unverified 0
  unverified quotes displayed: 0   target 0   | misquote rate (not VERIFIED): 0.00
  finding precision 0.56  target >= 0.8   | recall 0.71  target >= 0.7   (proposal rule: same type + span coverage >= 0.5; span-only: P 0.74 R 0.94)
  error buckets: quote altered -> review 0, quote altered -> unverified (close passage) 0, hallucinated (nothing similar) 0, mistyped 7, displayed but not in gold 10, gold missed 2
  classification accuracy 0.91 on 116 (finding x hypothesis)  target >= 0.8   | on gold-relevant only 0.95 on 22
  confusion (gold->model): CONTRADICTS->CONTRADICTS 3, CONTRADICTS->SUPPORTS 1, NOT_RELEVANT->CONTRADICTS 6, NOT_RELEVANT->NOT_RELEVANT 85, NOT_RELEVANT->SUPPORTS 3, SUPPORTS->SUPPORTS 18
  hypothesis status (model vs expected over scored interviews):
    H1: model MIXED        expected MIXED        ok
    H2: model MIXED        expected MIXED        ok
    H3: model MIXED        expected MIXED        ok
    H4: model MIXED        expected INSUFFICIENT MISMATCH
  planted contradictions surfaced: 1 / 3 scored (of 7 planted)   target >= 6 of 7 on the full set, >= 75% of the pairs scored
    C5 (H2): NOT surfaced  [supports side: ok; contradicts side: labelled SUPPORTS]
    C6 (H3): NOT surfaced  [supports side: ok; contradicts side: finding missing]
    C7 (H1): surfaced  [supports side: ok; contradicts side: ok]
  per interview: INT-05 5/7 gold found, 9 displayed, 0 review, 0 unverified; INT-06 5/7 gold found, 10 displayed, 0 review, 0 unverified; INT-07 5/8 gold found, 10 displayed, 0 review, 0 unverified; INT-08 7/9 gold found, 10 displayed, 0 review, 0 unverified
    INT-05: mistyped: problem!=past_behavior @F2, problem!=past_behavior @F6; extra displayed: "When I stopped, the game just died for three months." / "One guy still owes me from last year."
    INT-06: mistyped: workaround!=past_behavior @F2, workaround!=past_behavior @F6; extra displayed: "I send three reminders and people still say maybe an hour be" / "If we're nine instead of fourteen it's more expensive each, " / "Reminders, maybe? I don't know, I haven't thought about it."
    INT-07: mistyped: workaround!=problem @F4; missed: F5, F8; extra displayed: "people react with a thumbs up, which means nothing, by the w" / "people pay me back the same night" / "The chasing thing people talk about, that's not my experienc" / "I set an alarm for 8:58 on Mondays. That's the system."
    INT-08: mistyped: workaround!=past_behavior @F4, problem!=past_behavior @F1; extra displayed: "It's, honestly, it's demoralizing, I'm about to stop."
```
