/**
 * Headless smoke test: loads the extension with a mock ExtensionAPI, simulates
 * session_start, speaks via the tool and via Alt+R repeat, checks that the
 * footer status shows the 🔊 icon while `say` runs and clears afterwards, and
 * checks the summary nudge at agent_before_settle for long silent runs.
 * Run: node test/smoke.ts
 */
import ext from "../index.ts";

type Handler = (...args: any[]) => any;
const events: Record<string, Handler[]> = {};
const tools: Record<string, any> = {};
const commands: Record<string, any> = {};
const shortcuts: Record<string, any> = {};

const pi = {
  on(name: string, h: Handler) {
    (events[name] ??= []).push(h);
  },
  registerTool(t: any) {
    tools[t.name] = t;
  },
  registerCommand(name: string, c: any) {
    commands[name] = c;
  },
  registerShortcut(key: string, s: any) {
    shortcuts[key] = s;
  },
  appendEntry() {},
};

const statusUpdates: Array<string | undefined> = [];
const ctx = {
  hasUI: true,
  sessionManager: { getEntries: () => [] },
  ui: {
    setStatus: (_key: string, value?: string) => statusUpdates.push(value),
    notify: (msg: string) => console.log("notify:", msg),
    select: async () => undefined,
    confirm: async () => false,
    input: async () => undefined,
  },
};

const fire = async (name: string, event: unknown) => {
  const results: unknown[] = [];
  for (const h of events[name] ?? []) results.push(await h(event, ctx));
  return results;
};
const lastStatus = () => JSON.stringify(statusUpdates.at(-1));

ext(pi as any);

// Sanity: registrations exist
console.log("tool registered:", "speak" in tools);
console.log("commands:", Object.keys(commands));
console.log("shortcuts:", Object.keys(shortcuts));

// 1) Session start (mode defaults to "auto")
await fire("session_start", {});
console.log("1. after session_start:", lastStatus());

// 2) Speak via the tool -> icon should appear
const result = await tools.speak.execute("tc1", { text: "Smoke test in progress" }, undefined, undefined, ctx);
console.log("2. tool result:", JSON.stringify(result.content), "| status:", lastStatus());

// 3) Wait until `say` exits -> icon should clear back to mode label
await new Promise((r) => setTimeout(r, 4000));
console.log("3. after speech ended:", lastStatus());

// 4) Simulate an assistant answer, then Alt+R repeat -> icon again
await fire("agent_end", {
  messages: [{ role: "assistant", content: [{ type: "text", text: "The quick brown fox repeats now" }] }],
});
await shortcuts["alt+r"].handler(ctx);
console.log("4. after alt+r:", lastStatus());

// 5) New input should stop speech and clear the icon
await fire("input", {});
console.log("5. after input (stop):", lastStatus());

// 6) Long silent run -> agent_before_settle requests one spoken summary
await fire("session_start", {});
for (let i = 0; i < 6; i++) await fire("tool_call", { toolCallId: `t${i}`, toolName: "bash" });
const settleEvent = {
  type: "agent_before_settle",
  entries: [],
  continue: false,
  context: undefined,
  outcome: "completed",
};
const nudged = await fire("agent_before_settle", settleEvent);
console.log("6. nudge requested:", JSON.stringify(nudged[0]));

// 7) Boundary fires again (after the nudge continuation) -> no second nudge
const again = await fire("agent_before_settle", settleEvent);
console.log("7. second nudge suppressed:", again[0] === undefined);

// 8) Short run below the threshold -> no nudge
await fire("session_start", {});
await fire("tool_call", { toolCallId: "x", toolName: "bash" });
const short = await fire("agent_before_settle", settleEvent);
console.log("8. short run no nudge:", short[0] === undefined);

// 9) Long run where speak already produced audio -> no nudge
await fire("session_start", {});
for (let i = 0; i < 6; i++) await fire("tool_call", { toolCallId: `s${i}`, toolName: "bash" });
await tools.speak.execute("tc2", { text: "Announced already" }, undefined, undefined, ctx);
const spoken = await fire("agent_before_settle", settleEvent);
console.log("9. spoken run no nudge:", spoken[0] === undefined);

await fire("session_shutdown", {});
console.log("10. shutdown ok");