#!/usr/bin/env python3
"""Independent check of every quotation the model proposed in the saved runs.

Written separately from the TypeScript verifier and sharing no code with it.
For each finding in results/eval/<run>/extraction/*.json it asks three plain
questions of the transcript file:

  1. does the cited turn exist?
  2. is that turn spoken by the participant (not the interviewer)?
  3. is the quotation an exact substring of that turn's text?

A quotation that fails (3) is re-tested ignoring letter case only.
No third-party packages are needed:  python3 scripts/independent_quote_check.py
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUNS = ["run1_dev", "run1_heldout", "run2_dev", "run2_heldout", "run3_dev", "run3_heldout"]
INTERVIEWER_LABELS = {"i", "interviewer"}


def read_turns(path):
    """One turn per 'Speaker: text' line; turns are numbered from 1."""
    turns = []
    with open(path, encoding="utf-8") as handle:
        for line in handle.read().splitlines():
            match = re.match(r"^\s*([^:]{1,40}):\s?(.*)$", line)
            if match:
                turns.append((match.group(1).strip(), match.group(2)))
            elif line.strip() and turns:
                speaker, text = turns[-1]
                turns[-1] = (speaker, text + "\n" + line)
    return turns


def main():
    total = exact = case_only = 0
    problems = []
    for run in RUNS:
        pattern = os.path.join(ROOT, "results", "eval", run, "extraction", "*.json")
        for path in sorted(glob.glob(pattern)):
            interview_id = os.path.basename(path)[: -len(".json")]
            transcript = os.path.join(ROOT, "data", "evaluation", "transcripts", interview_id + ".txt")
            turns = read_turns(transcript)
            with open(path, encoding="utf-8") as handle:
                findings = json.load(handle)["output"]["findings"]
            for finding in findings:
                total += 1
                index = finding["turnIndex"]
                quote = finding["quote"]
                if not (isinstance(index, int) and 1 <= index <= len(turns)):
                    problems.append((run, interview_id, index, "turn does not exist", quote))
                    continue
                speaker, text = turns[index - 1]
                if speaker.lower() in INTERVIEWER_LABELS:
                    problems.append((run, interview_id, index, "interviewer turn", quote))
                    continue
                if quote in text:
                    exact += 1
                elif quote.lower() in text.lower():
                    case_only += 1
                else:
                    problems.append((run, interview_id, index, "not found in cited turn", quote))

    print(f"quotations checked:                    {total}")
    print(f"exact substring of the cited turn:     {exact}")
    print(f"same words, different letter case:     {case_only}")
    print(f"not found / wrong speaker / bad turn:  {len(problems)}")
    for run, interview_id, index, reason, quote in problems:
        print(f"  {run} {interview_id} turn {index}: {reason}: {quote[:80]!r}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
