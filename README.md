# pi-addons

My long-term collection of [pi](https://pi.dev) addons: custom
extensions, skills, prompt templates, and themes, packaged as one pi package.

## Install

```bash
pi install git:github.com/krasiyosifov/pi-addons
```

Or try it once without installing:

```bash
pi -e git:github.com/krasiyosifov/pi-addons
```

Manage with `pi list`, `pi remove git:github.com/krasiyosifov/pi-addons`,
and `pi update --extensions`.

## Layout

```
pi-addons/
├── extensions/          # pi extensions (one directory per extension, entry point index.ts)
│   ├── ctx-bar/         # context token bar as a footer status line
│   ├── pi-speak/        # speak final answers aloud via macOS `say`
│   └── stream-rate/     # live token counter + speed in the working spinner
├── skills/              # agent skills (one directory per skill, with SKILL.md)
│   └── review-changes/  # summarize git changes, approve before commit
├── prompts/             # prompt templates (Markdown files)
├── themes/              # themes (JSON files)
├── scripts/             # repo validation + pre-commit hook tooling
├── package.json         # pi-package manifest (conventional directories, no explicit pi paths)
└── CHANGELOG.md         # shown by pi after package updates
```

Discovery uses pi's conventional package directories — no `pi` manifest
section needed. Each addon is self-contained in its own directory; read the
README inside for details (e.g. [extensions/pi-speak/README.md](extensions/pi-speak/README.md)).

`prompts/` currently holds no templates — pi loads direct `.md` children of
that directory as prompt templates, so keep it free of notes and READMEs.

## Adding a new addon

- **Extension:** create `extensions/<name>/index.ts` (plus modules as needed);
  pi discovers `extensions/*/index.ts` automatically.
- **Skill:** create `skills/<name>/SKILL.md` with frontmatter (`name`, `description`).
- **Prompt template:** drop `<name>.md` into `prompts/`.
- **Theme:** drop `<name>.json` into `themes/`.

Bump `version` in `package.json` and add a `CHANGELOG.md` entry when the
update should be announced to installed instances.

## Local development

```bash
pi install ./path/to/pi-addons          # load from a local path
pi -e ./extensions/pi-speak/index.ts    # one-off extension test
```

Tests (plain Node ≥ 22.6, no dependencies):

```bash
node --test extensions/*/test/*.test.ts    # unit tests for all extensions
node extensions/pi-speak/test/smoke.ts     # manual pi-speak smoke script
```

## Validation & hooks

`scripts/validate.sh` runs the automatable parts of the repo validation:
unit tests, secrets/PII scan, personal-branding scan, dependency and layout
checks, and changelog version match. Run it manually any time:

```bash
./scripts/validate.sh
```

Install it as a pre-commit hook that blocks commits when validation fails:

```bash
./scripts/install-hooks.sh
```

Bypass once with `git commit --no-verify`. Rules that need human judgment
(docs wording, macOS no-op review, approval before commit) are not
automated — see AGENTS.md.
