/**
 * ctx-bar unit tests — Node built-in runner (node:test):
 *
 *   node --test extensions/ctx-bar/test/*.test.ts   (from repo root)
 *
 * Covers: fmt(), renderStatus() (bar scaling, colors, labels, edge cases),
 * and the extension wiring (event handlers, mock pi/ctx, shutdown clearing).
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import ctxBar, { BAR_WIDTH, STATUS_KEY, fmt, renderStatus } from "../index.ts";

// Test theme: wraps colors in tags so assertions can check both bar and color.
const theme = { fg: (c: string, s: string) => `<${c}>${s}</${c}>` };
const strip = (s: string) => s.replace(/<[^>]+>/g, "");

const W = 262_144; // typical 256k window

// =============================================================================
// fmt()
// =============================================================================

test("fmt: below 1000 → plain integer", () => {
	assert.equal(fmt(0), "0");
	assert.equal(fmt(999), "999");
});

test("fmt: 1000-9999 → one decimal k", () => {
	assert.equal(fmt(1000), "1.0k");
	assert.equal(fmt(9999), "10.0k");
});

test("fmt: 10k-999k → rounded k", () => {
	assert.equal(fmt(10_000), "10k");
	assert.equal(fmt(59_768), "60k");
	assert.equal(fmt(999_499), "999k");
});

test("fmt: >= 1M → M with one decimal", () => {
	assert.equal(fmt(1_000_000), "1.0M");
	assert.equal(fmt(1_500_000), "1.5M");
});

// =============================================================================
// renderStatus()
// =============================================================================

test("renderStatus: no usage → clear (undefined)", () => {
	assert.equal(renderStatus(undefined, theme), undefined);
});

test("renderStatus: null tokens (post-compaction) → dim ctx ?/window", () => {
	const s = renderStatus({ tokens: null, contextWindow: W, percent: null }, theme);
	assert.equal(s, `<dim>ctx ?/${fmt(W)}</dim>`);
});

test("renderStatus: bar scaling: 22.8% of window → 5/20 cells (regression: full-bar bug)", () => {
	// 22.8% of 262144 = 59768 tokens → 4.56 cells → round 5
	const tokens = Math.round(0.228 * W);
	const s = renderStatus({ tokens, contextWindow: W, percent: 22.8 }, theme);
	const bar = strip(s).slice(0, BAR_WIDTH);
	assert.equal(bar, "█".repeat(5) + "░".repeat(15), `got "${bar}"`);
});

test("renderStatus: bar fill matches window percent across the range", () => {
	for (const [windowPct, expectedFilled] of [
		[0, 0],
		[10, 2],
		[22.8, 5],
		[25, 5],
		[50, 10],
		[75, 15],
		[100, 20],
	] as const) {
		const tokens = Math.round((windowPct / 100) * W);
		const s = renderStatus({ tokens, contextWindow: W, percent: null }, theme);
		const bar = strip(s).slice(0, BAR_WIDTH);
		assert.equal(bar, "█".repeat(expectedFilled) + "░".repeat(BAR_WIDTH - expectedFilled), `${windowPct}% (got "${bar}")`);
	}
});

test("renderStatus: over 100% of window clamps to full bar, no negatives", () => {
	const s = renderStatus({ tokens: W * 2, contextWindow: W, percent: 200 }, theme);
	assert.equal(strip(s).slice(0, BAR_WIDTH), "█".repeat(BAR_WIDTH));
	assert.ok(!strip(s).includes("-"));
});

test("renderStatus: color thresholds: dim <= 70, warning > 70, error > 90", () => {
	const at = (pct: number) => renderStatus({ tokens: Math.floor((pct / 100) * W), contextWindow: W, percent: pct }, theme);
	assert.ok(at(70)!.startsWith("<dim>"), "70% → dim");
	assert.ok(at(70.1)!.startsWith("<warning>"), "70.1% → warning");
	assert.ok(at(90)!.startsWith("<warning>"), "90% → warning");
	assert.ok(at(90.1)!.startsWith("<error>"), "90.1% → error");
	assert.ok(at(100)!.startsWith("<error>"), "100% → error");
});

test("renderStatus: label shows the context token count", () => {
	const s = strip(renderStatus({ tokens: 59_768, contextWindow: W, percent: 22.8 }, theme)!);
	assert.ok(s.endsWith("60k"), s);
	assert.ok(!s.includes("/"), s); // just the count, not count/window
});

test("renderStatus: zero tokens → empty bar, label 0", () => {
	const s = renderStatus({ tokens: 0, contextWindow: W, percent: 0 }, theme);
	assert.ok(strip(s!).startsWith("░".repeat(BAR_WIDTH)), s);
	assert.ok(strip(s!).endsWith("0"), s);
});

test("renderStatus: zero/negative contextWindow does not crash (no div-by-zero)", () => {
	const s = renderStatus({ tokens: 1000, contextWindow: 0, percent: null }, theme);
	assert.ok(!strip(s!).includes("NaN") && !strip(s!).includes("Infinity"), s);
});

// =============================================================================
// Extension wiring (mock pi + ctx)
// =============================================================================

function mockCtx(overrides: Record<string, unknown> = {}) {
	const statuses: Record<string, string | undefined> = {};
	const handlers: Record<string, Array<(e: unknown, ctx: unknown) => void | Promise<void>>> = {};
	const ctx = {
		hasUI: true,
		ui: { theme, setStatus: (k: string, v: string | undefined) => { statuses[k] = v; } },
		getContextUsage: () => ({ tokens: Math.round(0.228 * W), contextWindow: W, percent: 22.8 }),
		...overrides,
	};
	const pi = { on: (evt: string, fn: (e: unknown, ctx: unknown) => void | Promise<void>) => { (handlers[evt] ??= []).push(fn); } };
	return { ctx, pi, handlers, statuses };
}

test("wiring: registers on the expected events", () => {
	const h: Record<string, unknown[]> = {};
	ctxBar({ on: (e: string, f: unknown) => { (h[e] ??= []).push(f); } } as never);
	for (const evt of ["session_start", "turn_end", "session_compact", "model_select", "session_shutdown"]) {
		assert.ok(h[evt]?.length, `${evt} handler registered`);
	}
});

test("wiring: turn_end sets a correctly scaled bar (22.8% → 5 cells + 60k)", async () => {
	const { ctx, pi, handlers, statuses } = mockCtx();
	ctxBar(pi as never);
	for (const f of handlers.turn_end!) await f({}, ctx);
	const s = statuses[STATUS_KEY];
	assert.ok(s, "status set");
	assert.equal(strip(s).slice(0, BAR_WIDTH), "█".repeat(5) + "░".repeat(15));
	assert.ok(strip(s).endsWith("60k"), s);
});

test("wiring: no UI → no status call", async () => {
	const { ctx, pi, handlers, statuses } = mockCtx({ hasUI: false });
	ctxBar(pi as never);
	for (const f of handlers.turn_end!) await f({}, ctx);
	assert.equal(statuses[STATUS_KEY], undefined);
});

test("wiring: no usage → status cleared", async () => {
	const { ctx, pi, handlers, statuses } = mockCtx({ getContextUsage: () => undefined });
	ctxBar(pi as never);
	for (const f of handlers.turn_end!) await f({}, ctx);
	assert.equal(statuses[STATUS_KEY], undefined);
});

test("wiring: session_shutdown clears the status", async () => {
	const { ctx, pi, handlers, statuses } = mockCtx();
	ctxBar(pi as never);
	for (const f of handlers.turn_end!) await f({}, ctx);
	assert.ok(statuses[STATUS_KEY]);
	for (const f of handlers.session_shutdown!) await f({}, ctx);
	assert.equal(statuses[STATUS_KEY], undefined);
});