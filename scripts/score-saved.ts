/**
 * Re-score saved model outputs without calling a model, and write a post-hoc analysis.
 *
 *   npm run rescore -- --runs run3_dev,run3_heldout --tag run3_pooled
 *
 * Pools the extraction/classification files of the named runs (each interview may appear once),
 * scores them with the same scorer as `npm run eval`, and adds analysis.json:
 *   - quote match kinds (exact vs normalized)
 *   - per gold finding: found under the strict rule, the span-only rule, partially overlapped, or not at all,
 *     broken down by the finding's role in gold (contradicts / supports / not relevant to every hypothesis)
 *   - extras split into "partial overlap with a gold quote" (a split or sub-span) and "no overlap" (not annotated)
 *   - every label disagreement with the model's stated reason
 *   - planted pairs under a lenient rule (any displayed finding overlapping the gold quote carries the gold label)
 * The lenient pair rule and the role breakdown are post hoc: they were defined after the first runs were read.
 * Use this after a label audit to re-score every run against the audited labels.
 */
import fs from "node:fs";
import path from "node:path";
import { loadDataset } from "@/lib/eval/dataset";
import { formatReport, goldSpans, scoreRun, type ClassificationOutput, type ExtractionOutput } from "@/lib/eval/score";
import { verifyQuoteInInterview } from "@/lib/verifier";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const runs = (arg("runs") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const tag = arg("tag");
if (runs.length === 0 || !tag) {
  console.error("usage: npm run rescore -- --runs <run>[,<run>] --tag <name>");
  process.exit(1);
}
const root = path.join(process.cwd(), "results", "eval");
const ds = loadDataset();
const extraction = new Map<string, ExtractionOutput>();
const classification = new Map<string, ClassificationOutput | null>();
for (const run of runs) {
  const dir = path.join(root, run, "extraction");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    const ext = JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")).output as ExtractionOutput;
    if (extraction.has(ext.interviewId)) throw new Error(`${ext.interviewId} appears in more than one run`);
    extraction.set(ext.interviewId, ext);
    const c = path.join(root, run, "classification", f);
    classification.set(ext.interviewId, fs.existsSync(c) ? (JSON.parse(fs.readFileSync(c, "utf-8")).output as ClassificationOutput) : null);
  }
}
const ordered = new Map(Array.from(extraction.entries()).sort(([a], [b]) => a.localeCompare(b)));
const scores = scoreRun(ds, ordered, classification, `[saved outputs: ${runs.join(" + ")}]`);

/* ---- post-hoc analysis ---- */
type Role = "contradicts" | "supports" | "not_relevant";
const roleTally: Record<Role, { gold: number; strict: number; span: number; partial: number; none: number }> = {
  contradicts: { gold: 0, strict: 0, span: 0, partial: 0, none: 0 },
  supports: { gold: 0, strict: 0, span: 0, partial: 0, none: 0 },
  not_relevant: { gold: 0, strict: 0, span: 0, partial: 0, none: 0 },
};
const typeTally: Record<string, { gold: number; strict: number; span: number }> = {};
const perGold: Record<string, unknown>[] = [];
const labelErrors: Record<string, unknown>[] = [];
const extras = { partialOverlap: 0, noOverlap: 0, items: [] as Record<string, unknown>[] };
const kinds = { exact: 0, normalized: 0 };
/** `${iid}|${goldId}` -> model indices of displayed findings overlapping that gold quote at all */
const overlapping = new Map<string, number[]>();

for (const [iid, ext] of ordered) {
  const interview = ds.interviews.get(iid)!;
  const gold = ds.gold.get(iid)!;
  const spans = goldSpans(ds, gold);
  const ver = ext.findings.map((f) => verifyQuoteInInterview(interview, f.quote, f.turnIndex));
  ver.forEach((v) => {
    if (v.status === "VERIFIED") kinds[v.matchKind === "exact" ? "exact" : "normalized"] += 1;
  });
  const m = scores.matches[iid];
  const spanByGold = new Map(m.span.map(([i, g]) => [g, i]));
  const strictGold = new Set(m.strict.map(([, g]) => g));
  const spanModel = new Set(m.span.map(([i]) => i));
  const overlapOf = (i: number, gid: string): number => {
    const v = ver[i];
    const g = spans.get(gid)!;
    if (v.status !== "VERIFIED" || !v.sourceSpan || v.matchedTurnIndex !== g.turn) return 0;
    return Math.max(0, Math.min(v.sourceSpan.absoluteEnd, g.end) - Math.max(v.sourceSpan.absoluteStart, g.start));
  };
  for (const g of gold.findings) {
    const labels = gold.hypotheses.map((h) => h.goldLabels[g.id]);
    const role: Role = labels.includes("CONTRADICTS") ? "contradicts" : labels.includes("SUPPORTS") ? "supports" : "not_relevant";
    const over = ext.findings.map((_, i) => i).filter((i) => overlapOf(i, g.id) > 0);
    overlapping.set(`${iid}|${g.id}`, over);
    const outcome = strictGold.has(g.id) ? "strict" : spanByGold.has(g.id) ? "span" : over.length ? "partial" : "none";
    roleTally[role].gold += 1;
    roleTally[role][outcome] += 1;
    typeTally[g.type] ??= { gold: 0, strict: 0, span: 0 };
    typeTally[g.type].gold += 1;
    if (outcome === "strict") typeTally[g.type].strict += 1;
    if (outcome === "strict" || outcome === "span") typeTally[g.type].span += 1;
    perGold.push({ interviewId: iid, goldId: g.id, type: g.type, role, outcome, quote: g.quote,
      modelType: spanByGold.has(g.id) ? ext.findings[spanByGold.get(g.id)!].type : null });
  }
  ext.findings.forEach((f, i) => {
    if (ver[i].status !== "VERIFIED" || spanModel.has(i)) return;
    const partial = gold.findings.find((g) => overlapOf(i, g.id) > 0);
    if (partial) extras.partialOverlap += 1; else extras.noOverlap += 1;
    extras.items.push({ interviewId: iid, modelIndex: i, type: f.type, quote: f.quote, overlapsGold: partial?.id ?? null });
  });
  const cl = classification.get(iid);
  if (cl) {
    for (const [i, gid] of m.span) {
      for (const h of gold.hypotheses) {
        const row = cl.labels.find((l) => l.findingIndex === i && l.hypothesisId === h.id);
        if (row && row.relation !== h.goldLabels[gid]) {
          labelErrors.push({ interviewId: iid, goldId: gid, hypothesisId: h.id, gold: h.goldLabels[gid], model: row.relation,
            modelFindingType: ext.findings[i].type, quote: ext.findings[i].quote, reasoning: row.reasoning ?? "" });
        }
      }
    }
  }
}
const lenientPairs = ds.hypotheses.plantedContradictions.map((p) => {
  const side = (ref: string, want: string): boolean => {
    const [iid, fid] = ref.split("/");
    const cl = classification.get(iid);
    if (!cl) return false;
    return (overlapping.get(`${iid}|${fid}`) ?? []).some((i) =>
      cl.labels.some((l) => l.findingIndex === i && l.hypothesisId === p.hypothesis && l.relation === want));
  };
  const strict = scores.contradictions.detail.find((d) => d.id === p.id)!;
  return { id: p.id, hypothesis: p.hypothesis, strict: strict.surfaced, strictDetail: [strict.supports, strict.contradicts],
    lenient: side(p.supports, "SUPPORTS") && side(p.contradicts, "CONTRADICTS") };
});
const analysis = {
  runs, quoteMatchKinds: kinds, recallByRole: roleTally, recallByType: typeTally, extras: { partialOverlap: extras.partialOverlap, noOverlap: extras.noOverlap },
  pairs: { strict: lenientPairs.filter((p) => p.strict).length, lenient: lenientPairs.filter((p) => p.lenient).length, total: lenientPairs.length, detail: lenientPairs },
  labelErrors, extraItems: extras.items, perGold,
};
const outDir = path.join(root, tag);
fs.mkdirSync(outDir, { recursive: true });
const report = formatReport(scores, ds.hypotheses.targetsFromProposal);
fs.writeFileSync(path.join(outDir, "scores.json"), JSON.stringify({ config: { pooledFrom: runs, at: new Date().toISOString() }, scores }, null, 2) + "\n");
fs.writeFileSync(path.join(outDir, "analysis.json"), JSON.stringify(analysis, null, 2) + "\n");
fs.writeFileSync(path.join(outDir, "report.md"), `# Re-scored saved outputs: ${runs.join(" + ")}\n\nNo model calls.\n\n\`\`\`\n${report}\n\`\`\`\n`);
console.log(report);
console.log("\nquote match kinds:", JSON.stringify(kinds));
console.log("recall by role:", JSON.stringify(roleTally));
console.log("recall by type:", JSON.stringify(typeTally));
console.log("extras:", JSON.stringify(analysis.extras), "| pairs strict/lenient/total:", analysis.pairs.strict, analysis.pairs.lenient, analysis.pairs.total);
console.log("label errors:", labelErrors.length);
