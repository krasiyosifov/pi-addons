/**
 * stream-rate — live output-token counter + generation speed for the
 * working indicator.
 *
 * While the assistant streams a response, replaces the default "Working..."
 * spinner message with something like:
 *
 *   Waiting... 1.2s                                  ← waiting for first token
 *   Generating... ↓ 1234 tok · 38 t/s · 1.2s ttft · 2.1s ← streaming
 *
 * From request send until the first token, an incrementing timer counts up
 * (every WAIT_TICK_MS); the first token hands over to the rate line.
 *
 * Wiring only: window/throttle/formatting logic lives in rate.ts (unit
 * tested). Token counts come from pi's own estimateTokens() — the ~4-chars/
 * token heuristic pi uses for context/compaction sizing, which works on
 * partial messages, making the live counter possible. Providers report exact
 * usage only in the final delta of a message.
 *
 * Timing anchor: `before_provider_request` fires right before the HTTP
 * request goes out — every transport pi-ai ships exposes the hook — so
 * TTFT/elapsed are measured from request send: true end-to-end latency,
 * correct even when the server or a proxy holds response headers back
 * until the first token.
 */
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { estimateTokens } from "@earendil-works/pi-coding-agent";
import { createRateTracker, formatWaiting } from "./rate.ts";

/** Waiting-timer tick (ms): the spinner counts up until the first token. */
const WAIT_TICK_MS = 100;

export default function streamRate(pi: ExtensionAPI) {
	const tracker = createRateTracker();
	let waitTimer: ReturnType<typeof setInterval> | null = null;

	const stopWaiting = () => {
		if (waitTimer !== null) {
			clearInterval(waitTimer);
			waitTimer = null;
		}
	};

	// setWorkingMessage is a no-op while no working indicator is active, so a
	// stray tick (e.g. after an abort) is harmless.
	const startWaiting = (ctx: ExtensionContext) => {
		stopWaiting();
		const anchor = Date.now();
		const tick = () => ctx.ui.setWorkingMessage(formatWaiting(Date.now() - anchor));
		tick();
		waitTimer = setInterval(tick, WAIT_TICK_MS);
	};

	pi.on("before_provider_request", (_event, ctx) => {
		tracker.start();
		startWaiting(ctx);
	});

	// message_update fires only for assistant streaming (per pi docs).
	pi.on("message_update", (event, ctx) => {
		const text = tracker.sample(estimateTokens(event.message));
		if (text !== null) {
			stopWaiting(); // first token: hand over from timer to rate line
			ctx.ui.setWorkingMessage(text);
		}
	});

	const finish = (_event: unknown, ctx: ExtensionContext) => {
		stopWaiting();
		tracker.end();
		// The TUI stores workingMessage and reuses it on the next run, so an
		// uncleared value would leak stale stats into the following agent run.
		// agent_end also fires on aborted runs, so this covers aborts.
		if (ctx.hasUI) ctx.ui.setWorkingMessage(undefined);
	};
	pi.on("agent_end", finish);
	pi.on("session_shutdown", finish);
}