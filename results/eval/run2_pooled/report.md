# Re-scored saved outputs: run2_dev + run2_heldout

No model calls.

```
SCORES [saved outputs: run2_dev + run2_heldout]  interviews: INT-01, INT-02, INT-03, INT-04, INT-05, INT-06, INT-07, INT-08
model findings 74: displayed 74 (VERIFIED) | review 0 (0 flagged meaning-risk) | unverified 0
  unverified quotes displayed: 0   target 0   | misquote rate (not VERIFIED): 0.00
  finding precision 0.58  target >= 0.8   | recall 0.72  target >= 0.7   (proposal rule: same type + span coverage >= 0.5; span-only: P 0.73 R 0.90)
  error buckets: quote altered -> review 0, quote altered -> unverified (close passage) 0, hallucinated (nothing similar) 0, mistyped 11, displayed but not in gold 20, gold missed 6
  classification accuracy 0.91 on 216 (finding x hypothesis)  target >= 0.8   | on gold-relevant only 0.93 on 41
  confusion (gold->model): CONTRADICTS->CONTRADICTS 7, CONTRADICTS->SUPPORTS 1, NOT_RELEVANT->CONTRADICTS 8, NOT_RELEVANT->NOT_RELEVANT 158, NOT_RELEVANT->SUPPORTS 9, SUPPORTS->CONTRADICTS 1, SUPPORTS->NOT_RELEVANT 1, SUPPORTS->SUPPORTS 31
  hypothesis status (model vs expected over scored interviews):
    H1: model MIXED        expected MIXED        ok
    H2: model MIXED        expected MIXED        ok
    H3: model MIXED        expected MIXED        ok
    H4: model MIXED        expected INSUFFICIENT MISMATCH
  planted contradictions surfaced: 4 / 7 scored (of 7 planted)   target >= 6 of 7 on the full set, >= 75% of the pairs scored
    C1 (H1): surfaced  [supports side: ok; contradicts side: ok]
    C2 (H1): surfaced  [supports side: ok; contradicts side: ok]
    C3 (H2): NOT surfaced  [supports side: ok; contradicts side: finding missing]
    C4 (H2): surfaced  [supports side: ok; contradicts side: ok]
    C5 (H2): NOT surfaced  [supports side: ok; contradicts side: labelled SUPPORTS]
    C6 (H3): NOT surfaced  [supports side: ok; contradicts side: finding missing]
    C7 (H1): surfaced  [supports side: ok; contradicts side: ok]
  per interview: INT-01 4/7 gold found, 9 displayed, 0 review, 0 unverified; INT-02 7/7 gold found, 9 displayed, 0 review, 0 unverified; INT-03 5/7 gold found, 8 displayed, 0 review, 0 unverified; INT-04 5/8 gold found, 9 displayed, 0 review, 0 unverified; INT-05 5/7 gold found, 9 displayed, 0 review, 0 unverified; INT-06 5/7 gold found, 10 displayed, 0 review, 0 unverified; INT-07 5/8 gold found, 10 displayed, 0 review, 0 unverified; INT-08 7/9 gold found, 10 displayed, 0 review, 0 unverified
    INT-01: mistyped: past_behavior!=problem @F1, past_behavior!=problem @F2, past_behavior!=problem @F5; extra displayed: "By Thursday night I still hadn't found a pitch." / "One person pays and then chases everyone. I'm usually that p"
    INT-02: extra displayed: "We played four a side with a rotating keeper, which is not f" / "I pay the full amount upfront because the complex wants it b"
    INT-03: mistyped: problem!=past_behavior @F6; missed: F5; extra displayed: "Sometimes we merge two groups, which is fine but then nobody" / "It's the extra people I find that are flaky, because they do"
    INT-04: missed: F1, F2, F6; extra displayed: "The only decent seven a side pitch we can afford is in Devot" / "two of the guys won't do that again because somebody rolled " / "I pay it, then everyone sends me their share." / "I've basically become the group's accountant, which I hate."
    INT-05: mistyped: problem!=past_behavior @F2, problem!=past_behavior @F6; extra displayed: "When I stopped, the game just died for three months." / "One guy still owes me from last year."
    INT-06: mistyped: workaround!=past_behavior @F2, workaround!=past_behavior @F6; extra displayed: "I send three reminders and people still say maybe an hour be" / "If we're nine instead of fourteen it's more expensive each, " / "Reminders, maybe? I don't know, I haven't thought about it."
    INT-07: mistyped: workaround!=problem @F4; missed: F5, F8; extra displayed: "people react with a thumbs up, which means nothing, by the w" / "people pay me back the same night" / "The chasing thing people talk about, that's not my experienc" / "I set an alarm for 8:58 on Mondays. That's the system."
    INT-08: mistyped: workaround!=past_behavior @F4, problem!=past_behavior @F1; extra displayed: "It's, honestly, it's demoralizing, I'm about to stop."
```
