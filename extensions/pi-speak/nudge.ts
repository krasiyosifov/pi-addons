/**
 * Spoken-summary nudge: decision logic for asking the model to speak a
 * concise summary when a long run ends without any spoken announcement.
 * Pure module — wiring lives in index.ts.
 */
import type { SpeakMode } from "./voice.ts";

/**
 * A run counts as long enough to deserve a spoken summary once it makes at
 * least this many non-speak tool calls.
 */
export const SUMMARY_NUDGE_MIN_TOOL_CALLS = 5;

/**
 * Hidden user-role message injected at agent_before_settle when a long run
 * ends silently. Asks for one concise summary via the speak tool instead of
 * letting the full answer be read aloud.
 */
export const SUMMARY_NUDGE_MESSAGE =
  "This was a long task and nothing has been spoken aloud yet. Use the speak tool now to give the user a concise one-or-two-sentence spoken summary of what was done and the main result. The full answer is already on screen — do not repeat it as text.";

export interface SummaryNudgeState {
  mode: SpeakMode;
  /** Non-speak tool calls made since the current settle flow started. */
  toolCallsThisRun: number;
  /** Whether the speak tool already produced audio this run. */
  spokeThisRun: boolean;
  /** Whether the nudge was already requested this run. */
  alreadyNudged: boolean;
}

/**
 * Whether to request one spoken summary at agent_before_settle.
 * Muted in "off" mode; never when the model already spoke, the run was too
 * short to matter, or the nudge already fired once (no continuation loops).
 */
export function shouldNudgeSummary(state: SummaryNudgeState): boolean {
  return (
    state.mode !== "off" &&
    !state.spokeThisRun &&
    !state.alreadyNudged &&
    state.toolCallsThisRun >= SUMMARY_NUDGE_MIN_TOOL_CALLS
  );
}