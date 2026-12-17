#!/usr/bin/env python3
"""How much can the small evaluation set actually support?

Each scored item (a reference finding found or missed, a displayed finding
matched or not, a label right or wrong) is treated as one Bernoulli trial with
an unknown success rate p. With a uniform Beta(1, 1) prior, k successes in n
trials give the posterior Beta(1 + k, 1 + n - k). The script prints, for each
saved pooled run:

  * the posterior mean and central 95% credible interval of each rate,
  * the posterior probability that the rate meets the target fixed in the
    proposal, and
  * the posterior probability that recall on supporting findings is higher
    than recall on contradicting findings.

Caveats that the numbers do not remove: findings from the same interview are
not independent trials, the three runs score the same 60 reference findings,
and the grouping by evidence role was chosen after seeing the results.

Uses only numpy and scipy.stats:  python3 scripts/recall_posterior.py
"""
import json
import os

import numpy as np
import scipy.stats as sts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUNS = ["run1_pooled", "run2_pooled", "run3_pooled"]
TARGETS = {"precision": 0.80, "recall": 0.70, "label accuracy": 0.80, "pairs surfaced": 0.75}


def posterior(k, n):
    return sts.beta(1 + k, 1 + n - k)


def describe(name, k, n, target=None):
    dist = posterior(k, n)
    low, high = dist.ppf([0.025, 0.975])
    line = f"  {name:<34} {k:>3}/{n:<3}  mean {dist.mean():.2f}  95% interval {low:.2f} to {high:.2f}"
    if target is not None:
        line += f"   P(rate >= {target:.2f}) = {dist.sf(target):.3f}"
    print(line)


def prob_greater(k_a, n_a, k_b, n_b):
    """P(p_a > p_b) for independent Beta posteriors, by numerical integration."""
    grid = np.linspace(0.0, 1.0, 200001)
    density_b = posterior(k_b, n_b).pdf(grid)
    tail_a = posterior(k_a, n_a).sf(grid)
    integrate = getattr(np, "trapezoid", None) or np.trapz  # numpy 2 renamed trapz
    return float(integrate(density_b * tail_a, grid))


def main():
    for run in RUNS:
        folder = os.path.join(ROOT, "results", "eval", run)
        with open(os.path.join(folder, "scores.json"), encoding="utf-8") as handle:
            scores = json.load(handle)["scores"]
        with open(os.path.join(folder, "analysis.json"), encoding="utf-8") as handle:
            analysis = json.load(handle)

        displayed = scores["quoteVerification"]["displayed"]
        gold = len(analysis["perGold"])
        matched = sum(1 for item in analysis["perGold"] if item["outcome"] == "strict")
        confusion = scores["classification"]["confusion"]
        labels_total = scores["classification"]["nAll"]
        labels_right = sum(count for pair, count in confusion.items() if pair.split("->")[0] == pair.split("->")[1])
        pairs = analysis["pairs"]
        roles = analysis["recallByRole"]

        print(run)
        describe("precision (matched / displayed)", matched, displayed, TARGETS["precision"])
        describe("recall (matched / reference)", matched, gold, TARGETS["recall"])
        describe("label accuracy", labels_right, labels_total, TARGETS["label accuracy"])
        describe("contradiction pairs surfaced", pairs["strict"], pairs["total"], TARGETS["pairs surfaced"])
        describe("recall, contradicting findings", roles["contradicts"]["strict"], roles["contradicts"]["gold"])
        describe("recall, supporting findings", roles["supports"]["strict"], roles["supports"]["gold"])
        describe("recall, not-relevant findings", roles["not_relevant"]["strict"], roles["not_relevant"]["gold"])
        p = prob_greater(
            roles["supports"]["strict"], roles["supports"]["gold"],
            roles["contradicts"]["strict"], roles["contradicts"]["gold"],
        )
        print(f"  P(supporting recall > contradicting recall) = {p:.3f}")
        print()


if __name__ == "__main__":
    main()
