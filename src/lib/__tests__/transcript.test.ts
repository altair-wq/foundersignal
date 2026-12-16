import { describe, it, expect } from "vitest";
import { buildInterview, splitIntoTurns, withInterviewerLabels } from "@/lib/transcript";
import { buildSampleInterview } from "@/data/sample";

describe("transcript parsing", () => {
  it("splits labelled lines into turns with exact offsets", () => {
    const raw = "Interviewer: Hello there.\nMateo: Hi!\n  continues here\n\nInterviewer: Bye.";
    const turns = splitIntoTurns(raw);
    expect(turns.map((t) => t.speakerLabel)).toEqual(["Interviewer", "Mateo", "Interviewer"]);
    for (const t of turns) {
      expect(raw.slice(t.start, t.end)).toBe(t.text);
    }
    expect(turns[1].text).toBe("Hi!\n  continues here");
  });

  it("handles Windows line endings", () => {
    const raw = "I: one\r\nP: two\r\nP: three";
    const turns = splitIntoTurns(raw);
    expect(turns).toHaveLength(3);
    for (const t of turns) expect(raw.slice(t.start, t.end)).toBe(t.text);
  });

  it("accepts non-ASCII speaker labels", () => {
    const raw = "Interviewer: What happened?\nLucía: We cancelled.\nJosé María: Same here.";
    const turns = splitIntoTurns(raw);
    expect(turns.map((t) => t.speakerLabel)).toEqual(["Interviewer", "Lucía", "José María"]);
  });

  it("returns no turns for an empty transcript", () => {
    expect(splitIntoTurns("")).toEqual([]);
    expect(splitIntoTurns("   \n\n ")).toEqual([]);
  });

  it("treats unlabelled text as a participant turn", () => {
    const turns = splitIntoTurns("just some text without a label");
    expect(turns).toHaveLength(1);
    expect(turns[0].speakerLabel).toBe("Unlabelled");
  });

  it("builds the sample interview with 32 alternating turns", () => {
    const interview = buildSampleInterview();
    expect(interview.turns).toHaveLength(32);
    expect(interview.turns[0].role).toBe("interviewer");
    expect(interview.turns[1].role).toBe("participant");
    expect(interview.turns.filter((t) => t.role === "participant")).toHaveLength(16);
    for (const t of interview.turns) {
      expect(interview.rawText.slice(t.start, t.end)).toBe(t.text);
      expect(t.index).toBe(interview.turns.indexOf(t) + 1);
    }
  });

  it("re-derives roles when interviewer labels change", () => {
    const iv = buildInterview({
      id: "x",
      title: "t",
      context: "c",
      source: "upload",
      rawText: "Ana: q?\nBen: a.",
    });
    expect(iv.interviewerLabels).toEqual(["Ana"]); // first speaker fallback
    const flipped = withInterviewerLabels(iv, ["Ben"]);
    expect(flipped.turns[0].role).toBe("participant");
    expect(flipped.turns[1].role).toBe("interviewer");
  });
});
