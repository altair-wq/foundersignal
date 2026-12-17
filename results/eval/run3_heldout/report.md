# Evaluation run run3_heldout

provider: anthropic · split: held_out · at: 2026-12-17T02:52:01.107Z

```
SCORES [anthropic / held_out / run3_heldout]  interviews: INT-05, INT-06, INT-07, INT-08
model findings 36: displayed 36 (VERIFIED) | review 0 (0 flagged meaning-risk) | unverified 0
  unverified quotes displayed: 0   target 0   | misquote rate (not VERIFIED): 0.00
  finding precision 0.67  target >= 0.8   | recall 0.77  target >= 0.7   (proposal rule: same type + span coverage >= 0.5; span-only: P 0.72 R 0.84)
  error buckets: quote altered -> review 0, quote altered -> unverified (close passage) 0, hallucinated (nothing similar) 0, mistyped 2, displayed but not in gold 10, gold missed 5
  classification accuracy 0.94 on 104 (finding x hypothesis)  target >= 0.8   | on gold-relevant only 1.00 on 19
  confusion (gold->model): CONTRADICTS->CONTRADICTS 2, NOT_RELEVANT->CONTRADICTS 4, NOT_RELEVANT->NOT_RELEVANT 79, NOT_RELEVANT->SUPPORTS 2, SUPPORTS->SUPPORTS 17
  hypothesis status (model vs expected over scored interviews):
    H1: model MIXED        expected MIXED        ok
    H2: model MIXED        expected MIXED        ok
    H3: model MIXED        expected MIXED        ok
    H4: model INSUFFICIENT expected INSUFFICIENT ok
  planted contradictions surfaced: 1 / 3 scored (of 7 planted)   target >= 6 of 7 on the full set, >= 75% of the pairs scored
    C5 (H2): surfaced  [supports side: ok; contradicts side: ok]
    C6 (H3): NOT surfaced  [supports side: ok; contradicts side: finding missing]
    C7 (H1): NOT surfaced  [supports side: ok; contradicts side: finding missing]
  per interview: INT-05 5/7 gold found, 7 displayed, 0 review, 0 unverified; INT-06 5/7 gold found, 8 displayed, 0 review, 0 unverified; INT-07 6/8 gold found, 11 displayed, 0 review, 0 unverified; INT-08 8/9 gold found, 10 displayed, 0 review, 0 unverified
    INT-05: mistyped: problem!=past_behavior @F6; missed: F2; extra displayed: "When I stopped, the game just died for three months."
    INT-06: mistyped: workaround!=past_behavior @F6; missed: F2; extra displayed: "I send three reminders" / "If we're nine instead of fourteen it's more expensive each, "
    INT-07: missed: F5, F8; extra displayed: "people react with a thumbs up, which means nothing, by the w" / "We go to the private complex in Núñez, which is fine but it'" / "people pay me back the same night" / "we had a referee once, a friend of a friend, which was weird" / "I set an alarm for 8:58 on Mondays."
    INT-08: missed: F1; extra displayed: "the booking part is easy for us because my friend's dad runs" / "it's, honestly, it's demoralizing, I'm about to stop."
```
