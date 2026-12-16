// Regenerates src/data/sample-interview-text.ts from the .txt sample.
import fs from "node:fs";
const txt = fs.readFileSync("public/samples/interview-001-football.txt", "utf8");
const out = `/**
 * Fictional customer-discovery interview used for the demonstration.
 * Generated from public/samples/interview-001-football.txt (keep both in sync
 * by re-running: node scripts/sync-sample-transcript.mjs).
 *
 * All names, places and events are invented. No real interview data is used.
 */
export const SAMPLE_INTERVIEW_TEXT = ${JSON.stringify(txt)};
`;
fs.writeFileSync("src/data/sample-interview-text.ts", out);
console.log("synced");
