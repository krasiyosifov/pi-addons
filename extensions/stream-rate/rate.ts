/**
 * Pure rate-tracking logic for stream-rate — no host imports, so it is
 * unit-testable with plain Node (test/rate.test.ts). index.ts feeds token
 * counts in (from pi's estimateTokens); the tracker owns the sliding window,
 * TTFT capture, render throttle, and message formatting.
 */

/** Sliding window for the rate (ms). */
export const WINDOW_MS = 5_000;
/** Display throttle (ms): message_update fires per token, render ~5/s. */
export const UPDATE_INTERVAL_MS = 200;

/** Waiting-phase message: elapsed time since request send, before the first token. */
export function formatWaiting(elapsedMs: number): string {
	return `Waiting... ${(elapsedMs / 1000).toFixed(1)}s`;
}

export interface RateTracker {
	/** Start of a new request: reset per-message stats. */
	start(): void;
	/** Record a token sample; returns the working-message text to render, or null when throttled. */
	sample(tokens: number): string | null;
	/** End of the agent run: reset state. */
	end(): void;
}

export function createRateTracker(now: () => number = Date.now): RateTracker {
	let samples: Array<{ t: number; tokens: number }> = [];
	let lastRender = 0;
	let startT: number | null = null; // time the current request was sent
	let ttftMs: number | null = null; // ms from message_start to first streamed content

	return {
		start() {
			samples = [];
			lastRender = 0;
			startT = now();
			ttftMs = null;
		},
		sample(tokens: number): string | null {
			const t = now();
			// Capture TTFT exactly once: the first sample is evicted by the
			// window trim, so it cannot be re-derived from samples later.
			if (ttftMs === null && startT !== null) ttftMs = t - startT;
			// The first sample anchors the window at the first token (not
			// request send), so time-to-first-token is excluded from the rate.
			samples.push({ t, tokens });
			while (samples.length > 2 && t - samples[0]!.t > WINDOW_MS) {
				samples.shift();
			}
			if (t - lastRender < UPDATE_INTERVAL_MS) return null;
			lastRender = t;

			// ` · 0.4s ttft · 2.1s` suffix (one decimal each); omitted if
			// startT is missing (defensive — should not happen).
			const timeSuffix =
				startT !== null
					? ` · ${((ttftMs ?? t - startT) / 1000).toFixed(1)}s ttft · ${((t - startT) / 1000).toFixed(1)}s`
					: "";
			const oldest = samples[0]!;
			const dt = t - oldest.t;
			// dt > 0 guards the division; the render throttle (UPDATE_INTERVAL_MS)
			// bounds the effective minimum window (~200 ms).
			if (dt > 0 && tokens > oldest.tokens) {
				const rate = Math.round((tokens - oldest.tokens) / (dt / 1000));
				return `Generating... ↓ ${tokens} tok · ${rate} t/s${timeSuffix}`;
			}
			return `Generating... ↓ ${tokens} tok${timeSuffix}`;
		},
		end() {
			samples = [];
			startT = null;
			ttftMs = null;
		},
	};
}