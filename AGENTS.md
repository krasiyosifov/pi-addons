# pi-addons — agent rules

This is a **public** pi addons package (extensions, skills, prompts, themes),
distributed via `pi install git:github.com/krasiyosifov/pi-addons`.
Everything committed here is publicly visible.

## Before EVERY commit — validation checklist

Run and pass all of these; do not commit on failure:

1. **Tests:** `node --test extensions/pi-speak/test/*.test.ts` must pass
   (plain Node ≥ 22.6, no `node_modules`). Update/add tests when changing
   pure modules (`text.ts`, `voice.ts`).
2. **Secrets & PII scan:** no tokens, API keys, passwords, private keys,
   emails, absolute home paths (`/Users/...`), or machine-specific data in
   any tracked file. Only the public repo URL may name the owner.
3. **No personal branding in prose:** describe the collection in first person
   ("My collection..."), never by personal name; the GitHub handle appears
   only in the repo/install URLs.
4. **Dependencies:** extensions have zero runtime dependencies. Host-provided
   packages (`@earendil-works/pi-*`, `typebox`) are type-only imports, never
   bundled or listed in `dependencies`. If a real dependency ever becomes
   necessary, declare it in `dependencies` and host packages in
   `peerDependencies: "*"`.
5. **Layout conventions:**
   - Extensions: `extensions/<name>/index.ts` (+ sibling modules); discovery
     is one level deep — no extra entry points outside `<name>/`.
   - Skills: `skills/<name>/SKILL.md` with `name` + `description` frontmatter.
   - Prompts: `prompts/<name>.md`. Themes: `themes/<name>.json`.
6. **Versioning & changelog:** any user-visible behavior change bumps
   `version` in `package.json` and adds a `CHANGELOG.md` entry
   (`## [x.y.z] - YYYY-MM-DD`). Changelog lives ONLY in `CHANGELOG.md`.
7. **Docs are current-state only:** READMEs describe how things work now —
   no history, no "was X", no superseded notes.
8. **macOS-only behavior:** extensions using macOS facilities must no-op on
   other platforms (`process.platform !== "darwin"`) and say so in the README.
9. **Human approval:** present the change review and get an explicit "yes"
   before `git commit` (review-changes skill). Never push without asking.

## Commit style

- Imperative subject ≤ 72 chars, blank line, body with *why*.
- One logical change per commit.