import { spawn, type ChildProcess } from "node:child_process";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { sanitize } from "./text.ts";
import { BG_VOICE, useBulgarianVoice, type SpeakMode, type SpeakVoice } from "./voice.ts";

let mode: SpeakMode = "auto";
let sessionCtx: ExtensionContext | undefined;
// Set + self-removing exit handlers: a killed say's late exit must not wipe a newer child.
const activeChildren = new Set<ChildProcess>();

export function getMode(): SpeakMode {
  return mode;
}
export function setMode(m: SpeakMode): void {
  mode = m;
}
export function setSessionCtx(ctx: ExtensionContext | undefined): void {
  sessionCtx = ctx;
}
export function isSpeaking(): boolean {
  return activeChildren.size > 0;
}

/** Footer status: 🔊 while any say process is alive, else the mode label. */
export function refreshSpeakStatus(): void {
  if (!sessionCtx?.hasUI) return;
  sessionCtx.ui.setStatus("pi-speak", activeChildren.size > 0 ? "🔊 speaking…" : `speak: ${mode}`);
}

/** Kill any running speech. */
export function stopSpeaking(): void {
  for (const c of activeChildren) {
    try {
      c.kill();
    } catch {}
  }
  activeChildren.clear();
  refreshSpeakStatus();
}

/** Spawn `say` for text; returns false when nothing is speakable. */
export function speak(text: string, voiceOverride?: SpeakVoice): boolean {
  const clean = sanitize(text);
  if (!clean) return false;
  stopSpeaking();
  // A leading "-" would be parsed as a say option; a leading space forces a message.
  const message = clean.startsWith("-") ? ` ${clean}` : clean;
  const args = useBulgarianVoice(mode, voiceOverride, clean) ? ["-v", BG_VOICE] : [];
  const child = spawn("say", [...args, message], { stdio: "ignore", detached: true });
  activeChildren.add(child);
  refreshSpeakStatus();
  child.on("exit", () => {
    activeChildren.delete(child);
    if (activeChildren.size === 0) refreshSpeakStatus();
  });
  child.unref();
  return true;
}