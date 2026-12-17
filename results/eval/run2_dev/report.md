# Evaluation run run2_dev

provider: anthropic · split: dev · at: 2026-12-17T02:38:30.393Z

```
SCORES [anthropic / dev / run2_dev]  interviews: INT-01, INT-02, INT-03, INT-04
model findings 35: displayed 35 (VERIFIED) | review 0 (0 flagged meaning-risk) | unverified 0
  unverified quotes displayed: 0   target 0   | misquote rate (not VERIFIED): 0.00
  finding precision 0.60  target >= 0.8   | recall 0.72  target >= 0.7   (proposal rule: same type + span coverage >= 0.5; span-only: P 0.71 R 0.86)
  error buckets: quote altered -> review 0, quote altered -> unverified (close passage) 0, hallucinated (nothing similar) 0, mistyped 4, displayed but not in gold 10, gold missed 4
  classification accuracy 0.90 on 100 (finding x hypothesis)  target >= 0.8   | on gold-relevant only 0.90 on 19
  confusion (gold->model): CONTRADICTS->CONTRADICTS 4, NOT_RELEVANT->CONTRADICTS 2, NOT_RELEVANT->NOT_RELEVANT 73, NOT_RELEVANT->SUPPORTS 6, SUPPORTS->CONTRADICTS 1, SUPPORTS->NOT_RELEVANT 1, SUPPORTS->SUPPORTS 13
  hypothesis status (model vs expected over scored interviews):
    H1: model MIXED        expected MIXED        ok
    H2: model MIXED        expected MIXED        ok
    H3: model SUPPORTED    expected SUPPORTED    ok
    H4: model MIXED        expected INSUFFICIENT MISMATCH
  planted contradictions surfaced: 1 / 2 scored (of 7 planted)   target >= 6 of 7 on the full set, >= 75% of the pairs scored
    C1 (H1): surfaced  [supports side: ok; contradicts side: ok]
    C3 (H2): NOT surfaced  [supports side: ok; contradicts side: finding missing]
  per interview: INT-01 4/7 gold found, 9 displayed, 0 review, 0 unverified; INT-02 7/7 gold found, 9 displayed, 0 review, 0 unverified; INT-03 5/7 gold found, 8 displayed, 0 review, 0 unverified; INT-04 5/8 gold found, 9 displayed, 0 review, 0 unverified
    INT-01: mistyped: past_behavior!=problem @F1, past_behavior!=problem @F2, past_behavior!=problem @F5; extra displayed: "By Thursday night I still hadn't found a pitch." / "One person pays and then chases everyone. I'm usually that p"
    INT-02: extra displayed: "We played four a side with a rotating keeper, which is not f" / "I pay the full amount upfront because the complex wants it b"
    INT-03: mistyped: problem!=past_behavior @F6; missed: F5; extra displayed: "Sometimes we merge two groups, which is fine but then nobody" / "It's the extra people I find that are flaky, because they do"
    INT-04: missed: F1, F2, F6; extra displayed: "The only decent seven a side pitch we can afford is in Devot" / "two of the guys won't do that again because somebody rolled " / "I pay it, then everyone sends me their share." / "I've basically become the group's accountant, which I hate."
```
