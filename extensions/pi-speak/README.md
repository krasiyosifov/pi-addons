# pi-speak

pi extension: speaks your final answers aloud via macOS `say`.

## How it works

- Captures the last assistant text of each run (`agent_end`).
- Speaks it when the run fully settles (`agent_settled`), skipped if aborted.
- **Spoken summaries:** for long runs (5+ non-speak tool calls), the agent is
  prompted to speak major decisions via the `speak` tool and a concise summary
  at the end. If such a run ends without any speech, pi-speak asks for one
  spoken summary before settling (muted in `off` mode).
- **Voice:** Cyrillic text → `say -v Daria` (Bulgarian); otherwise system default voice.
- Text is sanitized before speaking: code blocks, inline code, URLs, markdown
  syntax are stripped. The full sanitized text is spoken (no truncation).
- Speaking is fire-and-forget (`spawn` detached + `unref`), never blocks the TUI.
- Typing new input (`input` event) or session shutdown kills any running speech.

## Commands

- `/speak-config` — choose mode: `auto` (default, auto voice detection), `bg` (force Daria),
  `en` (force default voice), `off` (mute). The choice is persisted per session
  via `pi.appendEntry()` and restored on `session_start`/`/resume`.
- `/repeat` — speak the last answer aloud again on demand. Works as a one-shot
  even when the mode is `off` (auto-speak stays muted; this speaks once). Voice
  still follows the current mode / auto-detection.
- Footer status shows the current mode (`speak: auto` / `bg` / `en` / `off`) and
  switches to a **🔊 speaking…** icon while audio is actually playing —
  auto-speak, `speak` tool announcements, and Alt+R repeats alike. The icon
  clears as soon as `say` exits or speech is stopped.
- `Alt+S` (Option+S) — shortcut: stop the current speech immediately (also
  kills it on session shutdown).
- `Alt+R` (Option+R) — shortcut: same as `/repeat` (speak the last answer again);
  the 🔊 footer icon confirms it is talking.
  Both shortcuts require the terminal to send Option as meta:
  VS Code: `terminal.integrated.macOptionIsMeta: true`; iTerm2 → Profiles →
  Keys → Option = Esc+; Terminal.app → Profiles → Keyboard → "Use Option as
  Meta key".

## Tools

- `speak(text, voice?)` — the model proactively speaks major decisions while
  working (choosing an approach, resolving a tradeoff, taking an irreversible
  or risky action) and a concise one-or-two-sentence summary at the end of long
  tasks. `voice` is optional: `auto` (default, Cyrillic → Daria), `bg`, or `en`.
  A tool override beats the current mode's voice; `off` mode mutes auto-speak
  and the summary nudge, but not explicit tool calls. When the tool is used in
  a run, that run's final answer is **not** auto-spoken (the announcement is
  what you hear; the answer stays on screen), so the two never overlap. Guided
  by prompt guidelines to only use it for brief, high-value moments.

## Structure

Multi-file extension — pi discovers `extensions/pi-speak/index.ts`:

```
extensions/pi-speak/
├── index.ts     # pi wiring: events, commands, tool, shortcuts
├── speaker.ts   # `say` lifecycle, mode/session state, footer status
├── voice.ts     # voice selection + mode parsing (pure)
├── text.ts      # markdown sanitizing + message text extraction (pure)
├── nudge.ts     # spoken-summary nudge decision (pure)
└── test/
    ├── text.test.ts   # unit tests for text.ts
    ├── voice.test.ts  # unit tests for voice.ts
    ├── nudge.test.ts  # unit tests for nudge.ts
    └── smoke.ts       # headless integration smoke test
```

The pure modules (`text.ts`, `voice.ts`) hold all testable logic; `speaker.ts`
owns the side effects; `index.ts` only wires pi together.

## Tests

No runtime dependencies and no `node_modules/`: the tool schema is plain JSON
Schema (pi accepts any builder) and the only non-builtin imports are type-only,
erased at runtime. Everything runs headlessly on plain Node (≥ 22.6 enables
type stripping by default).

From the repository root:

```bash
node --test extensions/pi-speak/test/*.test.ts   # unit tests (text.ts, voice.ts)
node extensions/pi-speak/test/smoke.ts           # integration smoke test (spawns `say`)
```

## Run it

As part of the pi-addons package (from the repository root):

```bash
pi install ./path/to/pi-addons
```

Or one-off test from anywhere:

```bash
pi -e <repo>/extensions/pi-speak/index.ts
```

Hot-reload while iterating with `/reload` (when the extension lives in an
auto-discovered location such as `~/.pi/agent/extensions/`).

## Notes

- Non-macOS platforms are a no-op (`process.platform !== "darwin"`).