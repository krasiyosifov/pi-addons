# ctx-bar extension

A simple context-token bar as an extra footer status line.

```
~/projects/foo (main)
↑40k ↓3.6k R247k CH97.3% $0.029 10.1%/262k (auto)   ← built-in footer (untouched)
█████░░░░░░░░░░░░░░░░░ 60k                           ← ctx-bar
```

- **Implementation:** `extensions/ctx-bar/index.ts` (single file, no deps)
- **How it works:** `ctx.ui.setStatus("ctx-bar", …)` — pi renders extension
  statuses on a line appended *below* the built-in footer. The built-in footer
  (stats, cost, git branch, model, thinking level) is **not modified**, so this
  survives pi updates untouched.
- **What it shows:** a 20-cell bar scaled to the full context window plus the
  current context token count. Colors match the footer's context thresholds
  (>70% warning, >90% error, else dim). Right after compaction the token
  estimate is briefly unknown → `ctx ?/<window>`.
- **Data:** `ctx.getContextUsage()` — same source as the built-in footer.
- **Refresh:** `session_start`, `turn_end`, `session_compact`, `model_select`;
  cleared on `session_shutdown`.
- **Reload:** `/reload` in a running session, or restart pi.
- **Remove:** delete `extensions/ctx-bar/` from the package, then `/reload`
  (or `pi remove` the package).
- **Tests:** `node --test test/*.test.ts` from this directory, or
  `node --test extensions/*/test/*.test.ts` from the repo root (18 unit
  tests: formatting, bar scaling, color thresholds, edge cases, event wiring).