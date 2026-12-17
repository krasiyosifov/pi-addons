import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitize, extractText } from "../text.ts";

test("sanitize: removes fenced code blocks", () => {
  assert.equal(sanitize("before\n```js\nconst x = 1;\n```\nafter"), "before after");
});

test("sanitize: removes unterminated fence to end", () => {
  assert.equal(sanitize("ok\n```py\nprint(1)"), "ok");
});

test("sanitize: unwraps inline code", () => {
  assert.equal(sanitize("run `npm test` now"), "run npm test now");
});

test("sanitize: drops images, keeps link text", () => {
  assert.equal(sanitize("see ![alt](img.png) here"), "see here");
  assert.equal(sanitize("[docs](https://x.dev) are good"), "docs are good");
});

test("sanitize: removes bare URLs", () => {
  assert.equal(sanitize("visit https://example.com/a?b=1 ok"), "visit ok");
});

test("sanitize: strips headings, quotes, list markers", () => {
  assert.equal(sanitize("# Title\n> quote\n- item\n1. step"), "Title quote item step");
});

test("sanitize: unwraps emphasis", () => {
  assert.equal(sanitize("**bold** and _under_"), "bold and under");
});

test("sanitize: removes table pipes and hrules", () => {
  assert.equal(sanitize("a | b\n---"), "a b");
});

test("sanitize: collapses whitespace", () => {
  assert.equal(sanitize("  a \n\n  b  "), "a b");
});

test("sanitize: code-only text becomes empty", () => {
  assert.equal(sanitize("```\nfoo\n```"), "");
});

test("extractText: joins text blocks, ignores others", () => {
  const msg = { content: [{ type: "text", text: "a" }, { type: "tool_use" }, { type: "text", text: "b" }] };
  assert.equal(extractText(msg), "a\nb");
});

test("extractText: non-array / missing content yields empty string", () => {
  assert.equal(extractText({ content: "str" }), "");
  assert.equal(extractText({}), "");
  assert.equal(extractText(undefined), "");
});