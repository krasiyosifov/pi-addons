/**
 * Headless smoke test: loads the extension with a mock ExtensionAPI, simulates
 * session_start, speaks via the tool and via Alt+R repeat, and checks that the
 * footer status shows the 🔊 icon while `say` runs and clears afterwards.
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
  for (const h of events[name] ?? []) await h(event, ctx);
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

await fire("session_shutdown", {});
console.log("6. shutdown ok");