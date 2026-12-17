/**
 * Reproducible evaluation pipeline (WP5): transcript -> model extraction -> deterministic
 * verification -> model classification of VERIFIED findings -> status rule -> scores.
 *
 *   npm run eval -- --split dev --tag run1_dev                      # real model, dev half (tune on this)
 *   npm run eval -- --split held_out --tag run1_heldout             # real model, held-out half (report this)
 *   npm run eval -- --provider replay --tag mechanics               # gold replayed: mechanics only, NOT a result
 *   npm run eval -- --split all --tag run2 --resume                 # reuse saved extractions for interviews already run
 *
 * Options: --split dev|held_out|all (default all) · --provider anthropic|replay (default anthropic)
 *          --model <id> (default FOUNDERSIGNAL_MODEL or the adapter default) · --tag <name> (default timestamp)
 *          --only INT-01,INT-02 · --out <dir> (default results/eval) · --no-classify · --resume
 *
 * Needs ANTHROPIC_API_KEY (read from the environment, .env.local or .env). Every model call is
 * appended to results/eval/usage_log.jsonl with its token counts.
 */
import fs from "node:fs";
import path from "node:path";
import { interviewIdsForSplit, loadDataset } from "@/lib/eval/dataset";
import {
  formatReport,
  goldAsModel,
  scoreRun,
  type ClassificationOutput,
  type ExtractionOutput,
} from "@/lib/eval/score";
import { getProvider } from "@/lib/ai/provider";
import { DISCOUNT_REASON, getClassificationProvider } from "@/lib/ai/classify";
import { verifyQuoteInInterview } from "@/lib/verifier";

function loadEnvFiles() {
  for (const name of [".env.local", ".env"]) {
    const p = path.join(process.cwd(), name);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf-8").split(/\r?\n/)) {
      const m = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (!m || line.trim().startsWith("#")) continue;
      const value = m[2].replace(/^(['"])(.*)\1$/, "$2");
      if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    }
  }
}

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i >= 0) return process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : "true";
  return fallback;
}

function writeJson(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
}

async function main() {
  loadEnvFiles();
  const split = (arg("split", "all") as "dev" | "held_out" | "all");
  const providerName = arg("provider", "anthropic")!;
  const model = arg("model");
  if (model) process.env.FOUNDERSIGNAL_MODEL = model;
  const tag = arg("tag") ?? new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const outRoot = path.resolve(arg("out", path.join("results", "eval"))!);
  const outDir = path.join(outRoot, tag);
  const classify = arg("no-classify") !== "true";
  const resume = arg("resume") === "true";
  const only = arg("only")?.split(",").map((s) => s.trim()).filter(Boolean);

  const ds = loadDataset();
  let ids = interviewIdsForSplit(ds, split);
  if (only) ids = ids.filter((id) => only.includes(id));
  if (ids.length === 0) throw new Error("no interviews selected");
  const hypotheses = ds.hypotheses.hypotheses.map((h) => ({ id: h.id, statement: h.text }));
  const usageLog = path.join(outRoot, "usage_log.jsonl");
  const logUsage = (rec: Record<string, unknown>) => {
    fs.mkdirSync(outRoot, { recursive: true });
    fs.appendFileSync(usageLog, JSON.stringify({ ts: new Date().toISOString(), tag, ...rec }) + "\n");
  };

  const extraction = new Map<string, ExtractionOutput>();
  const classification = new Map<string, ClassificationOutput | null>();

  if (providerName === "replay") {
    console.log("REPLAY provider: gold fed back through verifier, classifier and scorer. Mechanics check only - never report as a model result.");
    const g = goldAsModel(ds, ids);
    for (const id of ids) {
      extraction.set(id, g.extraction.get(id)!);
      classification.set(id, classify ? g.classification.get(id)! : null);
    }
  } else {
    const extractor = getProvider();
    if (!extractor) throw new Error("No provider configured: set ANTHROPIC_API_KEY (environment, .env.local or .env).");
    const classifier = classify ? getClassificationProvider() : null;
    console.log(`provider ${extractor.name} / model ${extractor.model} · split ${split} · interviews ${ids.join(", ")} · tag ${tag}`);
    for (const id of ids) {
      const interview = ds.interviews.get(id)!;
      const extFile = path.join(outDir, "extraction", `${id}.json`);
      let ext: ExtractionOutput;
      if (resume && fs.existsSync(extFile)) {
        ext = JSON.parse(fs.readFileSync(extFile, "utf-8")).output as ExtractionOutput;
        console.log(`${id}: reusing saved extraction (${ext.findings.length} findings)`);
      } else {
        const t0 = Date.now();
        const res = await extractor.extract(interview);
        const seconds = Math.round((Date.now() - t0) / 100) / 10;
        ext = { interviewId: id, findings: res.findings.map((f) => ({ id: f.id, type: f.type, claim: f.claim, quote: f.quote, turnIndex: f.turnIndex })) };
        writeJson(extFile, { output: ext, meta: { provider: extractor.name, model: extractor.model, usage: extractor.lastUsage ?? null, seconds, at: new Date().toISOString() } });
        logUsage({ task: "extract", interviewId: id, provider: extractor.name, model: extractor.model, ...(extractor.lastUsage ?? {}), seconds });
      }
      extraction.set(id, ext);
      // Verify every finding; only VERIFIED ones go to the classifier (as in the app).
      const verifications = ext.findings.map((f) => verifyQuoteInInterview(interview, f.quote, f.turnIndex));
      const tally = { VERIFIED: 0, REVIEW: 0, UNVERIFIED: 0 };
      verifications.forEach((v) => (tally[v.status] += 1));
      console.log(`${id}: ${ext.findings.length} findings -> ${tally.VERIFIED} verified, ${tally.REVIEW} review, ${tally.UNVERIFIED} unverified`);
      verifications.forEach((v, i) => {
        const f = ext.findings[i];
        const warn = v.warnings.map((w) => w.code).filter((c) => c !== "NORMALIZED_MATCH").join(",");
        console.log(`   ${v.status.padEnd(10)} ${v.similarityScore.toFixed(2)} t${f.turnIndex}${v.matchedTurnIndex !== null && v.matchedTurnIndex !== f.turnIndex ? "->t" + v.matchedTurnIndex : ""} ${f.type.padEnd(13)} ${JSON.stringify(f.quote.slice(0, 90))}${warn ? " [" + warn + "]" : ""}`);
      });

      if (!classifier) {
        classification.set(id, null);
      } else {
        const clsFile = path.join(outDir, "classification", `${id}.json`);
        if (resume && fs.existsSync(clsFile)) {
          classification.set(id, JSON.parse(fs.readFileSync(clsFile, "utf-8")).output as ClassificationOutput);
          console.log(`${id}: reusing saved classification`);
          continue;
        }
        const verifiedAll = verifications.map((v, i) => (v.status === "VERIFIED" ? i : -1)).filter((i) => i >= 0);
        // Discount findings are NOT_RELEVANT by rule and never sent to the model (as in the app).
        const discountIdx = verifiedAll.filter((i) => ext.findings[i].type === "discount");
        const discountLabels = discountIdx.flatMap((i) =>
          hypotheses.map((h) => ({ findingIndex: i, hypothesisId: h.id, relation: "NOT_RELEVANT" as const, reasoning: DISCOUNT_REASON, nextQuestion: "" })),
        );
        const verifiedIdx = verifiedAll.filter((i) => ext.findings[i].type !== "discount");
        if (verifiedIdx.length === 0) {
          classification.set(id, { interviewId: id, labels: discountLabels });
          continue;
        }
        const idOf = (i: number) => ext.findings[i].id ?? `${id}-m${i}`;
        const input = {
          interviewId: id,
          hypotheses,
          findings: verifiedIdx.map((i) => ({ id: idOf(i), type: ext.findings[i].type, claim: ext.findings[i].claim, quote: ext.findings[i].quote })),
        };
        const t0 = Date.now();
        const res = await classifier.classify(input);
        const seconds = Math.round((Date.now() - t0) / 100) / 10;
        const indexOf = new Map(verifiedIdx.map((i) => [idOf(i), i]));
        const cls: ClassificationOutput = {
          interviewId: id,
          labels: res.labels
            .filter((l) => indexOf.has(l.findingId))
            .map((l) => ({ findingIndex: indexOf.get(l.findingId)!, hypothesisId: l.hypothesisId, relation: l.relation, reasoning: l.reasoning, nextQuestion: l.nextQuestion }))
            .concat(discountLabels),
        };
        writeJson(clsFile, { output: cls, meta: { provider: classifier.name, model: classifier.model, usage: classifier.lastUsage ?? null, seconds, at: new Date().toISOString(), sentFindings: verifiedIdx.length } });
        logUsage({ task: "classify", interviewId: id, provider: classifier.name, model: classifier.model, ...(classifier.lastUsage ?? {}), seconds });
        classification.set(id, cls);
        const counts: Record<string, number> = {};
        for (const l of cls.labels) counts[l.relation] = (counts[l.relation] ?? 0) + 1;
        console.log(`${id}: ${verifiedIdx.length} verified findings x ${hypotheses.length} hypotheses -> ${JSON.stringify(counts)}`);
        for (const l of cls.labels) if (l.relation !== "NOT_RELEVANT") console.log(`   [${l.findingIndex}] ${l.hypothesisId} ${l.relation.padEnd(11)} ${(l.reasoning ?? "").slice(0, 80)}${l.nextQuestion ? "  -> next: " + l.nextQuestion.slice(0, 70) : ""}`);
      }
    }
  }

  const label = `[${providerName}${providerName === "replay" ? " (mechanics only)" : ""} / ${split} / ${tag}]`;
  const scores = scoreRun(ds, extraction, classification, label);
  const report = formatReport(scores, ds.hypotheses.targetsFromProposal);
  console.log("\n" + "=".repeat(78) + "\n" + report);
  writeJson(path.join(outDir, "scores.json"), { config: { provider: providerName, model: process.env.FOUNDERSIGNAL_MODEL ?? null, split, tag, classify, at: new Date().toISOString() }, scores });
  fs.writeFileSync(path.join(outDir, "report.md"), `# Evaluation run ${tag}\n\nprovider: ${providerName} · split: ${split} · at: ${new Date().toISOString()}\n\n\`\`\`\n${report}\n\`\`\`\n`);

  // Hand-audit sheet: one row per displayed model finding, with the gold finding it matched (if any),
  // so the interpretation audit and the adjudication of "extra" findings are systematic.
  const csvEscape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const auditRows: string[] = [
    ["interviewId", "modelIndex", "status", "matchedGold", "matchRelation", "type", "quote", "claim", "valid_finding (y/n)", "claim_misreads_quote (y/n)", "note"].map(csvEscape).join(","),
  ];
  for (const [iid, ext] of extraction) {
    const per = scores.perInterview[iid];
    const gold = ds.gold.get(iid)!;
    ext.findings.forEach((f, i) => {
      const v = per.verifications[i];
      let matched = "-";
      let relation = "";
      for (const g of gold.findings) {
        const gv = verifyQuoteInInterview(ds.interviews.get(iid)!, g.quote, g.turnIndex);
        if (v.status !== "VERIFIED" || v.matchedTurn !== g.turnIndex || !gv.sourceSpan) continue;
        const mv = verifyQuoteInInterview(ds.interviews.get(iid)!, f.quote, f.turnIndex);
        if (!mv.sourceSpan) continue;
        const inter = Math.max(0, Math.min(mv.sourceSpan.absoluteEnd, gv.sourceSpan.absoluteEnd) - Math.max(mv.sourceSpan.absoluteStart, gv.sourceSpan.absoluteStart));
        const cov = inter / Math.max(1, gv.sourceSpan.absoluteEnd - gv.sourceSpan.absoluteStart);
        if (cov >= 0.5) {
          matched = g.id;
          relation = f.type === g.type ? "same type" : `type differs (gold ${g.type})`;
          break;
        }
        if (inter > 0) {
          matched = `${g.id} (partial ${Math.round(cov * 100)}%)`;
          relation = "sub-span or split";
        }
      }
      auditRows.push([iid, i, v.status, matched, relation, f.type, f.quote, f.claim, "", "", ""].map(csvEscape).join(","));
    });
  }
  fs.writeFileSync(path.join(outDir, "audit.csv"), auditRows.join("\n") + "\n");
  console.log(`\nwrote ${path.relative(process.cwd(), outDir)}/scores.json, report.md and audit.csv (hand-audit sheet)`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
