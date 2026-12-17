/**
 * stream-rate unit tests — Node built-in runner (node:test):
 *
 *   node --test extensions/stream-rate/test/*.test.ts   (from repo root)
 *
 * Covers the pure tracker (rate.ts): window anchoring/eviction, TTFT
 * capture and survival, render throttle, rate math, time formatting, and
 * per-message resets. Deterministic via an injected clock — no real waiting.
 * Token estimation itself is pi's estimateTokens() (host-provided; the
 * wiring in index.ts is thin, like pi-speak's index.ts).
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { createRateTracker, formatWaiting, UPDATE_INTERVAL_MS, WINDOW_MS } from "../rate.ts";

const T0 = 1_000_000; // clock origin used by all tests

function freshTracker() {
	let now = T0;
	const tracker = createRateTracker(() => now);
	return {
		tracker,
		advance: (ms: number) => {
			now += ms;
		},
	};
}

// Every test starts with tracker.start(): that fully resets the per-message
// state, so tests are independent.

test("constants: 5s sliding window, 200ms render throttle", () => {
	assert.equal(WINDOW_MS, 5_000);
	assert.equal(UPDATE_INTERVAL_MS, 200);
});

test("formatWaiting: elapsed seconds with one decimal", () => {
	assert.equal(formatWaiting(0), "Waiting... 0.0s");
	assert.equal(formatWaiting(1_234), "Waiting... 1.2s");
	assert.equal(formatWaiting(12_300), "Waiting... 12.3s");
	assert.equal(formatWaiting(60_000), "Waiting... 60.0s");
});

test("first sample shows count only — no rate at dt=0", () => {
	const { tracker } = freshTracker();
	tracker.start();
	assert.equal(tracker.sample(20), "Generating... ↓ 20 tok · 0.0s ttft · 0.0s");
});

test("shows rate once dt > 0 (exact math)", () => {
	const { tracker, advance } = freshTracker();
	tracker.start();
	tracker.sample(20); // first token at t0, dt=0 → no rate
	advance(300);
	// rate = (40 - 20) / 0.3s = 66.67 → 67
	assert.equal(tracker.sample(40), "Generating... ↓ 40 tok · 67 t/s · 0.0s ttft · 0.3s");
	advance(250); // t0+550
	// rate = (60 - 20) / 0.55s = 72.73 → 73
	assert.equal(tracker.sample(60), "Generating... ↓ 60 tok · 73 t/s · 0.0s ttft · 0.6s");
});

test("TTFT exclusion: rate reflects generation only, not pre-output wait", () => {
	const { tracker, advance } = freshTracker();
	tracker.start();
	advance(3_000);
	// Window anchored at the first token: dt = 0 → count only.
	assert.equal(tracker.sample(20), "Generating... ↓ 20 tok · 3.0s ttft · 3.0s");
	advance(1_000); // 1s of actual generation
	// rate = (120 - 20) / 1.0s = 100 (would be 24 if the 3s TTFT were counted)
	assert.equal(tracker.sample(120), "Generating... ↓ 120 tok · 100 t/s · 3.0s ttft · 4.0s");
});

test("no rate when tokens did not increase (stalled stream)", () => {
	const { tracker, advance } = freshTracker();
	tracker.start();
	tracker.sample(50);
	advance(300);
	assert.equal(tracker.sample(50), "Generating... ↓ 50 tok · 0.0s ttft · 0.3s");
});

test("throttles display updates (~5/s; first update after start always renders)", () => {
	const { tracker, advance } = freshTracker();
	tracker.start(); // lastRender reset → next sample renders
	assert.equal(tracker.sample(10), "Generating... ↓ 10 tok · 0.0s ttft · 0.0s");
	advance(50);
	assert.equal(tracker.sample(20), null); // 50 < 200 → skipped
	advance(50);
	assert.equal(tracker.sample(30), null); // 100 < 200 → skipped
	advance(100);
	// dt = 200ms → rate = (40 - 10) / 0.2s = 150; skipped samples still counted
	assert.equal(tracker.sample(40), "Generating... ↓ 40 tok · 150 t/s · 0.0s ttft · 0.2s");
});

test("sliding window evicts samples older than 5s (keeps ≥ 2)", () => {
	const { tracker, advance } = freshTracker();
	tracker.start();
	advance(250);
	tracker.sample(20); // anchor {t0+250, 20}
	advance(5_400); // t0+5650
	// Window keeps 2 samples: {t0+250,20}..{t0+5650,30}
	// rate = (30-20)/5.4s = 1.85 → 2
	assert.equal(tracker.sample(30), "Generating... ↓ 30 tok · 2 t/s · 0.3s ttft · 5.7s");
	advance(500); // t0+6150
	// t0+250 sample now evicted; window = {t0+5650,30}..{t0+6150,50}
	// rate = (50-30)/0.5s = 40 (would be ~8 without eviction)
	assert.equal(tracker.sample(50), "Generating... ↓ 50 tok · 40 t/s · 0.3s ttft · 6.2s");
});

test("TTFT survives sliding-window eviction (captured once, not re-derived)", () => {
	const { tracker, advance } = freshTracker();
	tracker.start();
	advance(400);
	tracker.sample(20); // ttft = 0.4s
	advance(1_700); // t0+2100
	tracker.sample(40);
	advance(5_000); // t0+7100
	// The first sample (t0+400) is evicted by the window trim, but TTFT was
	// captured once at the first update, so it must still show 0.4s.
	// rate = (60 - 40) / 5.0s = 4; elapsed 7.1s
	assert.equal(tracker.sample(60), "Generating... ↓ 60 tok · 4 t/s · 0.4s ttft · 7.1s");
});

test("elapsed advances while TTFT stays fixed", () => {
	const { tracker, advance } = freshTracker();
	tracker.start();
	advance(400);
	assert.equal(tracker.sample(20), "Generating... ↓ 20 tok · 0.4s ttft · 0.4s");
	advance(1_700); // t0+2100
	// rate = (40 - 20) / 1.7s = 11.76 → 12; elapsed 2.1s; ttft still 0.4s
	assert.equal(tracker.sample(40), "Generating... ↓ 40 tok · 12 t/s · 0.4s ttft · 2.1s");
});

test("end() then start() resets per-message stats", () => {
	const { tracker, advance } = freshTracker();
	tracker.start();
	advance(400);
	tracker.sample(20); // ttft = 0.4s
	tracker.end();
	tracker.start(); // new message at the same instant
	advance(100);
	// ttft = 100ms → 0.1s, not the previous message's 0.4s
	assert.equal(tracker.sample(20), "Generating... ↓ 20 tok · 0.1s ttft · 0.1s");
});

test("time formatting: one decimal (12 300 ms → 12.3s)", () => {
	const { tracker, advance } = freshTracker();
	tracker.start();
	advance(12_300);
	assert.equal(tracker.sample(20), "Generating... ↓ 20 tok · 12.3s ttft · 12.3s");
});