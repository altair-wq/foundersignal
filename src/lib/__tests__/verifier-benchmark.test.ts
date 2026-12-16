import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { runBenchmark, type Bench } from "@/lib/eval/benchmark";

/**
 * Evaluation A: the constructed quote-verifier benchmark in data/evaluation/verifier-benchmark.json,
 * run through the same helper the Evaluation page uses, so the page and the test cannot drift.
 */
const bench: Bench = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "data", "evaluation", "verifier-benchmark.json"), "utf-8"),
);
const run = runBenchmark(bench);

describe(`verifier benchmark ${bench.version} (${bench.cases.length} cases)`, () => {
  for (const row of run.rows) {
    const c = row.c;
    it(`${c.id} ${c.category} -> ${c.expectedStatus}${c.expectedFlags.length ? " +" + c.expectedFlags.join(",") : ""}`, () => {
      const detail = `status ${row.actual} (similarity ${row.r.similarityScore}, warnings ${row.r.warnings.map((w) => w.code).join(",")})`;
      expect(row.statusOk, detail).toBe(true);
      for (const f of c.expectedFlags) expect(row.flags, `flag ${f}; ${detail}`).toContain(f);
    });
  }

  it("never displays a case that must not be verified (0 false acceptances)", () => {
    expect(run.falseAcceptances).toBe(0);
  });

  it("verifies every authentic quotation (0 false rejections)", () => {
    expect(run.falseRejections).toBe(0);
  });

  it("passes every case", () => {
    expect(run.passed).toBe(bench.cases.length);
  });
});
