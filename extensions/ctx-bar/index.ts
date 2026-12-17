/**
 * ctx-bar — context token count bar as a footer status line.
 *
 * Adds a line BELOW the built-in pi footer (via ctx.ui.setStatus) showing
 * how many tokens are currently in the context, as a simple bar graph:
 *
 *   █████░░░░░░░░░░░░░░░░░ 60k
 *
 * The bar spans the full context window; the number is the current context
 * token count. The built-in footer (stats, cost, git branch, model,
 * thinking level) is left completely untouched — this only appends a status
 * line, so it keeps working across pi versions without maintenance.
 *
 * Data: ctx.getContextUsage() — the same source the built-in footer uses.
 * Colors match the footer's context thresholds: > 90% error, > 70% warning,
 * else dim. Refresh: session_start, turn_end, session_compact, model_select.
 *
 * Pure helpers (fmt, renderStatus) are exported for tests — run
 * `node --test extensions/ctx-bar/test/*.test.ts` after any change.
 *
 * Remove: delete this folder, then /reload (or restart pi).
 */

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

export const STATUS_KEY = "ctx-bar";
export const BAR_WIDTH = 20;

/** Same compact formatting as pi's built-in footer formatTokens(). */
export function fmt(n: number): string {
	if (n < 1000) return `${n}`;
	if (n < 10_000) return `${(n / 1000).toFixed(1)}k`;
	if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
	return `${(n / 1_000_000).toFixed(1)}M`;
}

/** Rendered status text for the footer line. Returns undefined to clear. */
export function renderStatus(
	usage: { tokens: number | null; contextWindow: number } | undefined,
	theme: { fg: (color: string, text: string) => string },
): string | undefined {
	if (!usage) return undefined;

	// Estimator unknown (e.g. right after compaction).
	if (usage.tokens === null) return theme.fg("dim", `ctx ?/${fmt(usage.contextWindow)}`);

	const ratio = usage.tokens / Math.max(1, usage.contextWindow);
	const filled = Math.min(BAR_WIDTH, Math.round(ratio * BAR_WIDTH));
	const bar = "█".repeat(filled) + "░".repeat(BAR_WIDTH - filled);
	const pct = ratio * 100;
	const color = pct > 90 ? "error" : pct > 70 ? "warning" : "dim";

	return `${theme.fg(color, bar)} ${theme.fg(color, fmt(usage.tokens))}`;
}

const REFRESH_EVENTS = ["session_start", "turn_end", "session_compact", "model_select"] as const;

export default function ctxBar(pi: ExtensionAPI) {
	for (const event of REFRESH_EVENTS) {
		pi.on(event, (_event, ctx: ExtensionContext) => {
			if (ctx.hasUI) ctx.ui.setStatus(STATUS_KEY, renderStatus(ctx.getContextUsage(), ctx.ui.theme));
		});
	}
	pi.on("session_shutdown", (_event, ctx) => {
		if (ctx.hasUI) ctx.ui.setStatus(STATUS_KEY, undefined);
	});
}