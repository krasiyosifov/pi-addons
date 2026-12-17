import { test } from "node:test";
import assert from "node:assert/strict";
import { useBulgarianVoice, parseMode } from "../voice.ts";

test("voice: explicit mode wins over text detection", () => {
  assert.equal(useBulgarianVoice("bg", undefined, "Hello"), true);
  assert.equal(useBulgarianVoice("en", undefined, "Здравей"), false);
});

test("voice: auto detects Cyrillic", () => {
  assert.equal(useBulgarianVoice("auto", undefined, "Здравей"), true);
  assert.equal(useBulgarianVoice("auto", undefined, "Hello"), false);
});

test("voice: tool override beats mode", () => {
  assert.equal(useBulgarianVoice("en", "bg", "Hello"), true);
  assert.equal(useBulgarianVoice("bg", "en", "Здравей"), false);
});

test("voice: override 'auto' falls back to mode", () => {
  assert.equal(useBulgarianVoice("bg", "auto", "Hello"), true);
  assert.equal(useBulgarianVoice("en", "auto", "Hello"), false);
});

test("voice: 'off' mode resolves like auto (gating happens elsewhere)", () => {
  assert.equal(useBulgarianVoice("off", undefined, "Здравей"), true);
  assert.equal(useBulgarianVoice("off", undefined, "Hello"), false);
});

test("parseMode: accepts the four valid modes", () => {
  assert.equal(parseMode("auto"), "auto");
  assert.equal(parseMode("bg"), "bg");
  assert.equal(parseMode("en"), "en");
  assert.equal(parseMode("off"), "off");
});

test("parseMode: rejects anything else", () => {
  assert.equal(parseMode("nope"), undefined);
  assert.equal(parseMode(undefined), undefined);
  assert.equal(parseMode(null), undefined);
  assert.equal(parseMode(42), undefined);
});