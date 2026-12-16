import type { Interview, Turn, SpeakerRole } from "./types";

const DEFAULT_INTERVIEWER_PATTERN =
  /^(interviewer|moderator|researcher|founder|facilitator|host|i|q|int)$/i;

export interface ParsedLine {
  speakerLabel: string;
  text: string;
  /** Offset of the text start in the raw document. */
  start: number;
  end: number;
}

/**
 * Splits a transcript into speaker turns.
 *
 * Expected format: one or more lines per turn, each turn starting with a
 * speaker label followed by a colon, e.g.
 *
 *   Interviewer: Can you walk me through the last game you organised?
 *   Mateo: Sure. So last Friday...
 *   and the next line without a label continues the previous turn.
 *
 * Offsets point into the original `rawText`, so no characters are lost or
 * rewritten; `text` is an exact substring of `rawText`.
 */
export function splitIntoTurns(rawText: string): ParsedLine[] {
  const lines: ParsedLine[] = [];
  // Speaker labels may contain any letters (e.g. "Lucía", "Interviewer 2", "P1").
  const labelRe = /^([\p{L}][\p{L}\p{N} .'\-_]{0,40}?)\s*:\s?/u;

  let cursor = 0;
  let current: ParsedLine | null = null;

  const pieces = rawText.split(/\r?\n/);
  for (let i = 0; i < pieces.length; i++) {
    const line = pieces[i];
    const lineStart = cursor;
    cursor += line.length + 1; // +1 for the newline (approximation is fine for \n; \r\n handled below)
    if (rawText[lineStart + line.length] === "\r") cursor += 1;

    if (line.trim().length === 0) {
      continue;
    }

    const m = labelRe.exec(line);
    if (m) {
      const label = m[1].trim();
      const textStart = lineStart + m[0].length;
      const textEnd = lineStart + line.length;
      current = {
        speakerLabel: label,
        text: rawText.slice(textStart, textEnd),
        start: textStart,
        end: textEnd,
      };
      lines.push(current);
    } else if (current) {
      // continuation line: extend the current turn so text stays a substring
      current.end = lineStart + line.length;
      current.text = rawText.slice(current.start, current.end);
    } else {
      // text before any label: treat as an unlabelled participant turn
      current = {
        speakerLabel: "Unlabelled",
        text: rawText.slice(lineStart, lineStart + line.length),
        start: lineStart,
        end: lineStart + line.length,
      };
      lines.push(current);
    }
  }

  // trim trailing whitespace from each turn without breaking offsets
  for (const l of lines) {
    const trimmedEnd = l.text.replace(/\s+$/, "").length;
    l.end = l.start + trimmedEnd;
    l.text = rawText.slice(l.start, l.end);
  }
  return lines;
}

export function guessInterviewerLabels(lines: ParsedLine[]): string[] {
  const labels = Array.from(new Set(lines.map((l) => l.speakerLabel)));
  const guessed = labels.filter((l) => DEFAULT_INTERVIEWER_PATTERN.test(l));
  if (guessed.length > 0) return guessed;
  // Fall back to the first speaker, who usually asks the first question.
  return labels.length > 1 ? [labels[0]] : [];
}

export function buildTurns(
  interviewId: string,
  lines: ParsedLine[],
  interviewerLabels: string[],
): Turn[] {
  const interviewerSet = new Set(interviewerLabels.map((l) => l.toLowerCase()));
  return lines.map((l, i) => {
    const role: SpeakerRole = interviewerSet.has(l.speakerLabel.toLowerCase())
      ? "interviewer"
      : "participant";
    return {
      id: `${interviewId}-t${i + 1}`,
      index: i + 1,
      speakerLabel: l.speakerLabel,
      role,
      text: l.text,
      start: l.start,
      end: l.end,
    };
  });
}

export interface BuildInterviewOptions {
  id: string;
  title: string;
  context: string;
  participantDescription?: string;
  source: Interview["source"];
  rawText: string;
  interviewerLabels?: string[];
}

export function buildInterview(opts: BuildInterviewOptions): Interview {
  const lines = splitIntoTurns(opts.rawText);
  const interviewerLabels = opts.interviewerLabels ?? guessInterviewerLabels(lines);
  return {
    id: opts.id,
    title: opts.title,
    context: opts.context,
    participantDescription: opts.participantDescription,
    source: opts.source,
    rawText: opts.rawText,
    turns: buildTurns(opts.id, lines, interviewerLabels),
    interviewerLabels,
  };
}

/** Re-derives speaker roles after the user changes which labels are interviewers. */
export function withInterviewerLabels(
  interview: Interview,
  interviewerLabels: string[],
): Interview {
  const lines = splitIntoTurns(interview.rawText);
  return {
    ...interview,
    interviewerLabels,
    turns: buildTurns(interview.id, lines, interviewerLabels),
  };
}

export function participantTurns(interview: Interview): Turn[] {
  return interview.turns.filter((t) => t.role === "participant");
}

export function speakerLabels(interview: Interview): string[] {
  return Array.from(new Set(interview.turns.map((t) => t.speakerLabel)));
}
