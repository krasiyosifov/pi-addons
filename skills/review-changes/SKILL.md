---
name: review-changes
description: Show a concise, easy-to-read summary of pending git changes and request human approval before committing. Use before ANY commit, or when the user asks to review or approve changes.
---

# Review changes before commit

No commit happens without explicit human approval. Run this procedure
before every `git commit`.

## Procedure

1. **Collect the change set:**
   - `git status --short` (untracked, modified, staged)
   - `git diff HEAD --stat` (per-file change size)
   - `git diff HEAD` for the actual content (read it; do not guess)

2. **Summarize each file in one line** — what changed and why, inferred
   from the diff. Group by kind: added / modified / deleted. Skip pure
   formatting noise; mention it in one aggregated line if present.

3. **Check repo rules** and flag violations explicitly:
   - Docs contain history information (changelogs, "was X", superseded
     statuses) → violation of the current-state-only rule
   - New claims without citations and without an [ASSUMPTION] marker
   - Commit message prepared with *why* + evidence (required for
     decisions and non-obvious changes)

4. **Present the review as rendered Markdown** — never wrap the whole
   review in a code block; pi renders assistant output as Markdown and
   fenced blocks display poorly. Use this structure:

   - `## Review: <N> files (+<added>/-<removed>)` as a heading
   - the files section is grouped by change type with short sections
     (`Added`, `Modified`, `Deleted`, `Renamed` — omit empty groups),
     each entry one line: icon + git letter + path + line counts +
     one-line summary, e.g. `  ✏️ M README.md (+4/-0) — adds rule 6`.
     Counts come from `git diff HEAD --numstat` (untracked files: count
     added lines). Letters follow `git status --short`: M modified,
     A added, D deleted, R renamed, C copied, U unmerged (⚠️ — blocks
     commit until resolved), ? untracked. Icons: ✏️ M, ➕ A, 🗑️ D,
     📝 R, ⚠️ U, ➕ ? untracked.
   - `**Rules:** OK | violations: …` as a line
   - the proposed commit message in a fenced block (it is literally
     verbatim text, so a code block is appropriate there)
   - the approval question in bold: **Approve commit? (yes / no / changes)**

5. **Wait for approval.** Commit only on an explicit "yes". On "no" or
   "changes", do not commit; apply the requested corrections and
   re-present.

## Rules for the summary itself

- One line per file.
- Rendered Markdown only; no diff output pasted into the review — the
  human reads the summary, not the patch. They can ask for detail on any
  specific file.
- If the change set is larger than ~10 files or ~300 lines, say so
  explicitly — large changes deserve extra scrutiny.