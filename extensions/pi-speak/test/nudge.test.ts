import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldNudgeSummary, SUMMARY_NUDGE_MIN_TOOL_CALLS, type SummaryNudgeState } from "../nudge.ts";

const base: SummaryNudgeState = {
  mode: "auto",
  toolCallsThisRun: SUMMARY_NUDGE_MIN_TOOL_CALLS + 5,
  spokeThisRun: false,
  alreadyNudged: false,
};

test("nudge: long run that ended silently gets one summary request", () => {
  assert.equal(shouldNudgeSummary(base), true);
});

test("nudge: fires at exactly the threshold", () => {
  assert.equal(shouldNudgeSummary({ ...base, toolCallsThisRun: SUMMARY_NUDGE_MIN_TOOL_CALLS }), true);
});

test("nudge: below the threshold stays silent", () => {
  assert.equal(shouldNudgeSummary({ ...base, toolCallsThisRun: SUMMARY_NUDGE_MIN_TOOL_CALLS - 1 }), false);
  assert.equal(shouldNudgeSummary({ ...base, toolCallsThisRun: 0 }), false);
});

test("nudge: skipped when the tool already spoke this run", () => {
  assert.equal(shouldNudgeSummary({ ...base, spokeThisRun: true }), false);
});

test("nudge: fires at most once per run", () => {
  assert.equal(shouldNudgeSummary({ ...base, alreadyNudged: true }), false);
});

test("nudge: respects off mode", () => {
  assert.equal(shouldNudgeSummary({ ...base, mode: "off" }), false);
});

test("nudge: active in every audible mode", () => {
  for (const mode of ["auto", "bg", "en"] as const) {
    assert.equal(shouldNudgeSummary({ ...base, mode }), true);
  }
});