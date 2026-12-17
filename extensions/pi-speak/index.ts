/**
 * pi-speak — speak final answers aloud via macOS `say`.
 *
 * Wiring only: text cleaning lives in text.ts, voice selection in voice.ts,
 * the `say` process lifecycle and footer status in speaker.ts.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { extractText } from "./text.ts";
import { parseMode } from "./voice.ts";
import { shouldNudgeSummary, SUMMARY_NUDGE_MESSAGE } from "./nudge.ts";
import {
  getMode,
  isSpeaking,
  refreshSpeakStatus,
  setMode,
  setSessionCtx,
  speak,
  stopSpeaking,
} from "./speaker.ts";

const ENTRY_TYPE = "pi-speak-config";

type NotifyCtx = { hasUI: boolean; ui: { notify: (msg: string, level?: string) => void } };

export default function (pi: ExtensionAPI): void {
  if (process.platform !== "darwin") return; // macOS `say` only

  let lastAssistantText = ""; // pending auto-speak, consumed at settle
  let lastAnswerText = ""; // latest answer, kept for /repeat
  let toolSpokeThisRun = false; // suppress auto-speak when the tool already spoke
  let toolCallsThisRun = 0; // non-speak tool calls, for the summary nudge
  let nudgedThisRun = false; // the summary nudge fires at most once per run

  pi.on("session_start", async (_event, ctx) => {
    setMode("auto"); // reset, then restore persisted mode (newest entry wins)
    for (const entry of ctx.sessionManager.getEntries()) {
      if (entry.type === "custom" && entry.customType === ENTRY_TYPE) {
        const m = parseMode((entry.data as { mode?: unknown })?.mode);
        if (m) setMode(m);
      }
    }
    lastAssistantText = "";
    lastAnswerText = "";
    toolSpokeThisRun = false;
    toolCallsThisRun = 0;
    nudgedThisRun = false;
    setSessionCtx(ctx);
    refreshSpeakStatus();
  });

  pi.on("agent_end", async (event) => {
    const assistants = event.messages.filter((m) => m.role === "assistant");
    const text = extractText(assistants[assistants.length - 1]);
    if (text.trim()) {
      lastAssistantText = text;
      lastAnswerText = text;
    }
  });

  // Long silent runs get one request for a concise spoken summary before settling.
  pi.on("tool_call", async (event) => {
    if (event.toolName !== "speak") toolCallsThisRun++;
  });

  pi.on("agent_before_settle", async (event) => {
    if (
      !shouldNudgeSummary({
        mode: getMode(),
        toolCallsThisRun,
        spokeThisRun: toolSpokeThisRun,
        alreadyNudged: nudgedThisRun,
      })
    ) {
      return;
    }
    nudgedThisRun = true;
    return {
      entries: [
        ...event.entries,
        {
          type: "custom_message",
          customType: "pi-speak-summary-nudge",
          content: SUMMARY_NUDGE_MESSAGE,
          display: false,
        },
      ],
      continue: true,
    };
  });

  pi.on("agent_settled", async (event) => {
    const spokeViaTool = toolSpokeThisRun;
    toolSpokeThisRun = false;
    toolCallsThisRun = 0;
    nudgedThisRun = false;
    const text = lastAssistantText;
    lastAssistantText = "";
    if (!event.aborted && !spokeViaTool && getMode() !== "off" && text) speak(text);
  });

  pi.on("input", async () => {
    stopSpeaking(); // user is interacting again
    toolSpokeThisRun = false;
    toolCallsThisRun = 0;
    nudgedThisRun = false;
    return { action: "continue" };
  });

  pi.on("session_shutdown", async () => {
    stopSpeaking();
    setSessionCtx(undefined);
  });

  pi.registerTool({
    name: "speak",
    label: "Speak",
    description:
      "Speak text aloud to the user via macOS say. Use for major decisions made while working and for a concise summary at the end of long tasks — short, important announcements the user should hear without reading the screen.",
    promptSnippet: "Speak major decisions and short summaries aloud",
    promptGuidelines: [
      "Call speak when you make a major decision while working — choosing an approach, resolving a tradeoff, or taking an irreversible or risky action — so the user hears key moments without watching the screen.",
      "Call speak at the end of a long or multi-step task with a concise one-or-two-sentence summary of what was done and the main result.",
      "Use speak only for brief, high-value moments; do not narrate every step or speak normal answers.",
      "Keep speak text to one or two short sentences; it is read aloud verbatim.",
    ],
    // Plain JSON Schema: pi accepts any builder; avoids a typebox dependency.
    parameters: {
      type: "object",
      required: ["text"],
      properties: {
        text: { type: "string", description: "Text to speak aloud" },
        voice: {
          type: "string",
          enum: ["auto", "bg", "en"],
          description: "Voice to use; auto detects Cyrillic -> Bulgarian (Daria)",
        },
      },
    } as never,
    async execute(_toolCallId, params) {
      // Only suppress auto-speak if audio actually started.
      toolSpokeThisRun = speak(params.text, params.voice);
      return { content: [{ type: "text", text: "Spoken aloud." }], details: {} };
    },
  });

  /** One-shot replay of the last answer; works even when mode is "off". */
  function repeat(ctx: NotifyCtx): void {
    if (!lastAnswerText) {
      if (ctx.hasUI) ctx.ui.notify("Nothing to repeat yet", "info");
      return;
    }
    if (!speak(lastAnswerText) && ctx.hasUI) {
      ctx.ui.notify("Nothing speakable in the last answer", "info");
    }
  }

  // Both shortcuts need Option-as-meta in the terminal (see README).
  pi.registerShortcut("alt+s", {
    description: "Stop speaking (pi-speak)",
    handler: async (ctx) => {
      const wasTalking = isSpeaking();
      stopSpeaking();
      if (ctx.hasUI) ctx.ui.notify(wasTalking ? "Stopped speaking" : "Nothing was being spoken", "info");
    },
  });
  pi.registerShortcut("alt+r", {
    description: "Repeat last answer (pi-speak)",
    handler: async (ctx) => repeat(ctx),
  });

  pi.registerCommand("speak-config", {
    description: "Choose the auto-speak mode for final answers (macOS say)",
    async handler(_args, ctx) {
      const choice = await ctx.ui.select("Speak final answers:", [
        "auto — speak, voice auto-detected (Cyrillic → Daria)",
        "bg — speak, Bulgarian voice (Daria)",
        "en — speak, default English voice",
        "off — don't speak",
      ]);
      if (!choice) return;
      const next = choice.startsWith("auto") ? "auto" : choice.startsWith("bg") ? "bg" : choice.startsWith("en") ? "en" : "off";
      setMode(next);
      pi.appendEntry(ENTRY_TYPE, { mode: next });
      stopSpeaking();
      refreshSpeakStatus();
      if (ctx.hasUI) ctx.ui.notify(`pi-speak: ${next}`, "info");
    },
  });

  pi.registerCommand("repeat", {
    description: "Speak the last answer aloud again (works even when auto-speak is off)",
    async handler(_args, ctx) {
      repeat(ctx);
    },
  });
}