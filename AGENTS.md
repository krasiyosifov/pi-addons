# pi-addons — agent rules

This is a **public** pi addons package (extensions, skills, prompts, themes),
distributed via `pi install git:github.com/krasiyosifov/pi-addons`.
Everything committed here is publicly visible.

## Before EVERY commit — validation checklist

Run and pass all of these; do not commit on failure. The mechanical parts
are automated in `scripts/validate.sh` (install as a pre-commit hook with
`scripts/install-hooks.sh`); judging whether a change is user-visible and
rules 8–10 stay manual.

1. **Tests:** `node --test extensions/*/test/*.test.ts` must pass
   (plain Node ≥ 22.6, no `node_modules`; Node's built-in `node:test`
   runner). Unit tests live in `extensions/<name>/test/*.test.ts`;
   update/add them when changing pure modules.
2. **Secrets & PII scan:** no tokens, API keys, passwords, private keys,
   emails, absolute home paths (`/Users/...`), or machine-specific data in
   any tracked file. Only the public repo URL may name the owner.
3. **No personal branding in prose:** describe the collection in first person
   ("My collection..."), never by personal name; the GitHub handle appears
   only in the repo/install URLs.
4. **Dependencies:** extensions have zero runtime dependencies in
   `package.json`. Host-provided packages (`@earendil-works/pi-*`, `typebox`)
   are resolved by pi at runtime — import their types and helpers freely, but
   never bundle or vendor them and never list them in `dependencies`. If a
   real dependency ever becomes necessary, declare it in `dependencies` and
   host packages in `peerDependencies: "*"`.
5. **Layout conventions:**
   - Extensions: `extensions/<name>/index.ts` (+ sibling modules); discovery
     is one level deep — no extra entry points outside `<name>/`.
   - Skills: `skills/<name>/SKILL.md` with `name` + `description` frontmatter.
   - Prompts: `prompts/<name>.md`. Themes: `themes/<name>.json`.
6. **Structure matches pi docs:** when adding or moving an addon, check the
   layout against the docs in the installed pi release
   (`@earendil-works/pi-coding-agent/docs/`). Discovery rules: extensions load
   only from `extensions/<name>/index.ts` (one level deep); skills only from
   `<name>/SKILL.md`; themes only from `*.json`; prompts load **direct `.md`
   children only** (non-recursive) — keep `prompts/` free of READMEs and
   notes, or they become stray prompt templates.
7. **Versioning & changelog:** any change that alters what users of the
   package see, install, or invoke (extension behavior, skills, prompts,
   themes) requires both:
   - a `version` bump in `package.json` (minor for new addons or behavior
     changes, patch for fixes);
   - a `## [x.y.z] - YYYY-MM-DD` entry in `CHANGELOG.md` at the package
     root.
   Why both: pi shows entries newer than the last seen version under
   "Extension Updates" after an update, matching `CHANGELOG.md` headings
   against the `version` field — without a bump, no entry is ever shown.
   Write entries for users: what they get or can do, in addon terms — no
   implementation details (API names, file paths, tooling/test commands).
   The changelog lives ONLY in `CHANGELOG.md`; internal repo mechanics
   (scripts, tests, agent rules, repo docs) belong in git history.
8. **Docs are current-state only:** READMEs describe how things work now —
   no history, no "was X", no superseded notes.
9. **macOS-only behavior:** extensions using macOS facilities must no-op on
   other platforms (`process.platform !== "darwin"`) and say so in the README.
10. **Human approval:** present the change review and get an explicit "yes"
   before `git commit` (review-changes skill). Never push without asking.

## Commit style

- Imperative subject ≤ 72 chars, blank line, body with *why*.
- One logical change per commit.