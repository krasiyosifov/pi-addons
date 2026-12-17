# stream-rate extension

Live output-token counter and generation speed in pi's working indicator.

From the moment the request goes out until the first token arrives, an
incrementing timer counts up (every 100 ms); the first token hands over to
the rate line:

```
Waiting... 1.2s                                      ← waiting for first token
Generating... ↓ 1234 tok · 38 t/s · 1.2s ttft · 2.1s    ← streaming
```

- **tok** — estimated output tokens in the current assistant message, using
  pi's own `estimateTokens()` (~4-chars/token heuristic; providers report
  exact usage only in the final delta of a message)
- **t/s** — generation speed over a 5 s sliding window anchored at the first
  token, so time-to-first-token never dilutes the rate; shown from the first
  ~200 ms of generation
- **ttft** — time from request send to the first streamed token, end-to-end
  (network, server queue, prefill). Anchored at `before_provider_request`,
  so it stays accurate even when the server or a proxy holds response
  headers back until the first token
- **elapsed** — time since the request was sent

Both time fields are per assistant message.

## Files

- `index.ts` — event wiring (`before_provider_request` / `message_update` /
  `agent_end` / `session_shutdown`) and the wait timer
- `rate.ts` — pure rate logic: sliding window, TTFT capture, render throttle,
  message formatting (no host imports, so it is unit-testable)
- `test/rate.test.ts` — unit tests: plain `node:test`, injected fake clock,
  zero dependencies

## Behavior notes

- Display updates are throttled to ~5/s — `message_update` fires per token.
- The working message is cleared at `agent_end`: the TUI stores
  `workingMessage` and reuses it on the next run, so an uncleared value would
  leak stale stats into the following agent run.
- When each new request goes out, the spinner resets to the incrementing
  timer. Between messages (while tools run), the spinner keeps the last
  message's stats until the next request — considered informative.
- The timer is cleared on `agent_end` (which also fires on aborted runs) and
  on `session_shutdown`; `setWorkingMessage` is a no-op while no working
  indicator is active, so a stray tick is harmless.

## Limitations

- **Estimated tokens, not exact.** The value at message end is typically
  within ~10–20% of the real count. CJK/multibyte text skews the estimate
  (1 CJK char ≈ 1 token, not 0.25).
- **Rate can dip** when the model stalls mid-stream (network/thinking pause);
  that is accurate, not a bug.
- The count is **per assistant message**, not per agent run — a run can span
  many messages (think → tool → think → …).

## Usage

Tests: `node --test extensions/stream-rate/test/*.test.ts` from the repo root.
Reload: `/reload` in a running session, or restart pi.
Remove: delete `extensions/stream-rate/` from the package, then `/reload`.