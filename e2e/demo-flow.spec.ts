import { test, expect, type Page } from "@playwright/test";

/**
 * End-to-end run of the CP191 demo sequence against the production build.
 * Uses the system Chrome. Console errors are collected and asserted empty.
 */

function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

test("full demo sequence works end to end", async ({ page }) => {
  const errors = collectConsoleErrors(page);

  // STEP 1: launch
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /from interview transcript to traceable evidence/i })).toBeVisible();
  await expect(page.getByTestId("mode-indicator")).toContainText(/prepared demo mode/i);

  // STEP 2: load the sample interview
  await page.getByTestId("load-sample").first().click();
  await expect(page.getByText("includes the fictional sample")).toBeVisible();

  // STEP 3: open the transcript, numbered speaker turns
  await page.getByRole("link", { name: /^Interviews$/ }).first().click();
  await expect(page).toHaveURL(/\/interviews$/);
  await page.getByTestId("open-int-001").click();
  await expect(page).toHaveURL(/\/interviews\/int-001$/);
  await expect(page.getByTestId("turn-1")).toContainText("Interviewer");
  await expect(page.getByTestId("turn-2")).toContainText("Mateo");
  await expect(page.getByTestId("turn-32")).toBeVisible();
  await expect(page.getByText("Participant turns (evidence)")).toBeVisible();

  // STEP 4: evidence board shows all four finding types
  await page.getByRole("link", { name: /evidence board/i }).first().click();
  await expect(page).toHaveURL(/\/evidence$/);
  await expect(page.getByTestId("finding-grid")).toBeVisible();
  for (const id of ["F1", "F2", "F3", "F4", "F5", "F6", "F7"]) {
    await expect(page.getByTestId(`finding-${id}`)).toHaveAttribute("data-status", "VERIFIED");
  }
  const grid = page.getByTestId("finding-grid");
  await expect(grid.getByText("Problem", { exact: true }).first()).toBeVisible();
  await expect(grid.getByText("Workaround", { exact: true }).first()).toBeVisible();
  await expect(grid.getByText("Past behaviour", { exact: true }).first()).toBeVisible();
  await expect(grid.getByText("Discounted", { exact: true }).first()).toBeVisible();
  // review queue is empty for the reference annotations
  await expect(page.getByTestId("review-queue")).toContainText("Nothing needs review");

  // filters work
  await page.getByTestId("filter-REVIEW").click();
  await expect(page.getByText(/No needs review findings match/i)).toBeVisible();
  await page.getByTestId("filter-ALL").click();
  await expect(page.getByTestId("finding-grid")).toBeVisible();

  // STEP 5: view source of a verified quotation -> navigates and highlights
  await page.getByTestId("view-source-F3").click();
  await expect(page).toHaveURL(/\/interviews\/int-001\?finding=F3/);
  const mark = page.getByTestId("source-highlight");
  await expect(mark).toBeVisible();
  await expect(mark).toHaveText("The booking is annoying but the dropping out is what actually kills games");
  await expect(page.getByTestId("turn-10")).toHaveClass(/fs-turn-active/);
  await expect(mark).toBeInViewport();

  // STEP 6: back to the board, open verifier, exact quote -> VERIFIED
  await page.getByRole("link", { name: /back to evidence board/i }).click();
  await expect(page).toHaveURL(/\/evidence$/);
  await page.getByTestId("toggle-verifier").click();
  await page.getByTestId("preset-exact").click();
  await expect(page.getByTestId("verify-result")).toHaveAttribute("data-status", "VERIFIED");
  await expect(page.getByTestId("verify-result")).toContainText("verifier agrees");

  // STEP 7: change a number -> REVIEW with meaning-risk warning (recomputed live)
  await page.getByTestId("verify-quote").fill("only fourteen people showed up, so we cancelled");
  await expect(page.getByTestId("verify-result")).toHaveAttribute("data-status", "REVIEW");
  await expect(page.getByTestId("verify-result")).toContainText("MEANING_RISK_NUMBER");
  // add a negation instead -> still REVIEW with negation warning
  await page.getByTestId("verify-quote").fill("only four people did not show up, so we cancelled");
  await expect(page.getByTestId("verify-result")).toHaveAttribute("data-status", "REVIEW");
  await expect(page.getByTestId("verify-result")).toContainText("MEANING_RISK_NEGATION");

  // STEP 8: fabricated quotation -> UNVERIFIED
  await page.getByTestId("preset-fabricated").click();
  await expect(page.getByTestId("verify-result")).toHaveAttribute("data-status", "UNVERIFIED");

  // adding the fabricated candidate puts it in the review queue, not the verified set
  await page.getByTestId("verify-add").click();
  await expect(page.getByTestId("verify-added")).toContainText("M1");
  await expect(page.getByTestId("review-queue")).toContainText("M1");
  await expect(page.getByTestId("review-queue").getByTestId("finding-M1")).toHaveAttribute("data-status", "UNVERIFIED");

  // open the verifier's source link for a REVIEW item and check highlight
  await page.getByTestId("preset-number").click();
  await expect(page.getByTestId("verify-result")).toHaveAttribute("data-status", "REVIEW");
  await page.getByTestId("verify-open-source").click();
  await expect(page).toHaveURL(/\/interviews\/int-001\?turn=10&start=\d+&end=\d+/);
  await expect(page.getByTestId("source-highlight")).toHaveText("only four people showed up, so we cancelled");

  // STEP 9-12: hypothesis tracker
  await page.getByRole("link", { name: /^Hypotheses$/ }).first().click();
  await expect(page).toHaveURL(/\/hypotheses$/);
  await page.getByTestId("hypothesis-H1").click();
  const analysis = page.getByTestId("hypothesis-analysis");
  await expect(analysis).toHaveAttribute("data-status", "MIXED");
  await expect(analysis).toContainText("Mixed evidence");
  await expect(analysis).toContainText("Students struggle mainly because football pitches are hard to book.");
  await expect(page.getByTestId("column-supporting-evidence")).toContainText("F1");
  await expect(page.getByTestId("column-supporting-evidence")).toContainText("F2");
  await expect(page.getByTestId("column-contradicting-evidence")).toContainText("F3");
  await expect(page.getByTestId("column-contradicting-evidence")).toContainText("F4");
  await expect(page.getByTestId("column-not-relevant-discounted")).toContainText("F6");
  await expect(analysis).toContainText("player dropouts and attendance problems");
  await expect(page.getByTestId("next-question")).toContainText("Can you walk me through the last time a game was cancelled");
  await expect(page.getByTestId("next-question")).toContainText("Prepared example question");

  // the unverified manual finding M1 is offered for classification but, once classified, is excluded
  await expect(page.getByTestId("unclassified-M1")).toBeVisible();
  await page.getByTestId("unclassified-M1").getByLabel("Reasoning").fill("test");
  await page.getByTestId("unclassified-M1").getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("excluded")).toContainText("M1");
  await expect(analysis).toHaveAttribute("data-status", "MIXED");

  // user-added hypothesis starts INSUFFICIENT
  await page.getByTestId("hypothesis-input").fill("Organisers would pay to avoid chasing players for money.");
  await page.getByTestId("hypothesis-add").click();
  await expect(page.getByTestId("hypothesis-analysis")).toHaveAttribute("data-status", "INSUFFICIENT");

  // source link from the tracker
  await page.getByTestId("hypothesis-H1").click();
  await page.getByTestId("source-F1").click();
  await expect(page.getByTestId("source-highlight")).toHaveText("We spent ages trying to find a pitch for Friday");

  // STEP 13: evaluation page renders live results
  await page.getByRole("link", { name: /^Evaluation$/ }).first().click();
  await expect(page.getByRole("heading", { name: /verifier test cases: 17 of 17 pass/i })).toBeVisible();

  // state survives reload
  await page.reload();
  await page.goto("/evidence");
  await expect(page.getByTestId("finding-F1")).toBeVisible();

  // Reset demo works
  await page.goto("/");
  await page.getByRole("button", { name: /reset demo/i }).first().click();
  await page.getByRole("button", { name: /confirm reset/i }).first().click();
  await expect(page.getByText("none loaded")).toBeVisible();

  expect(errors, `console errors: ${errors.join("\n")}`).toEqual([]);
});

test("upload a transcript and verify a quote against it", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/interviews");
  await page.getByLabel("Or paste the transcript").fill(
    "Interviewer: What happened last week?\nLucía: We had to cancel because the pitch was double-booked.\nInterviewer: Ok.",
  );
  await page.getByLabel("Title").fill("Lucía test");
  await page.getByRole("button", { name: "Import transcript" }).click();
  await expect(page).toHaveURL(/\/interviews\/int-001$/);
  await expect(page.getByTestId("turn-2")).toContainText("Lucía");
  await expect(page.getByText("Uploaded .txt")).toBeVisible();

  await page.goto("/evidence?verify=1");
  await page.getByTestId("verify-turn").selectOption("2");
  await page.getByTestId("verify-quote").fill("the pitch was double-booked");
  await page.getByTestId("verify-run").click();
  await expect(page.getByTestId("verify-result")).toHaveAttribute("data-status", "VERIFIED");

  // quoting the interviewer is not accepted
  await page.getByTestId("verify-turn").selectOption("1");
  await page.getByTestId("verify-quote").fill("What happened last week?");
  await expect(page.getByTestId("verify-result")).toHaveAttribute("data-status", "REVIEW");
  await expect(page.getByTestId("verify-result")).toContainText("INTERVIEWER_SPEECH");

  expect(errors, `console errors: ${errors.join("\n")}`).toEqual([]);
});

test("empty and malformed inputs do not crash", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/interviews");
  await page.getByLabel("Or paste the transcript").fill("   \n\n ");
  await expect(page.getByRole("button", { name: "Import transcript" })).toBeDisabled();
  await page.getByLabel("Or paste the transcript").fill("no labels here at all");
  await page.getByRole("button", { name: "Import transcript" }).click();
  // unlabelled text is treated as a single participant turn
  await expect(page.getByTestId("turn-1")).toContainText("Unlabelled");

  await page.goto("/interviews/does-not-exist");
  await expect(page.getByText("Interview not found")).toBeVisible();

  await page.goto("/interviews/int-001?finding=NOPE&turn=abc");
  await expect(page.getByTestId("turn-1")).toBeVisible();

  const res = await page.request.post("/api/ai/extract", { data: { nonsense: true } });
  expect([400, 503]).toContain(res.status());

  expect(errors, `console errors: ${errors.join("\n")}`).toEqual([]);
});
