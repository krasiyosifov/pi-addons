# Changelog

## [0.5.0] - 2026-12-17

- `pi-speak` extension: the agent now speaks major decisions aloud while it
  works and a concise summary when long tasks finish; long tasks that end
  without any speech get a spoken summary requested automatically.

## [0.4.0] - 2026-12-17

- `stream-rate` extension: live output-token count and generation speed in
  the working spinner while the agent answers — tokens received, tokens/s,
  time-to-first-token, and elapsed time for the current message.

## [0.3.0] - 2026-12-17

- `ctx-bar` extension: context window usage as a filled bar with the
  current token count, on a status line below the pi footer (warning
  color above 70%, error above 90%).

## [0.2.0] - 2026-12-17

- `review-changes` skill: summarize pending git changes and request
  explicit human approval before every commit.

## [0.1.0] - 2026-01-30

- Initial package layout: `extensions/`, `skills/`, `prompts/`, `themes/`.
- `pi-speak` extension: speaks final answers aloud via macOS `say`, with
  `/speak-config`, `/repeat`, the `speak` tool, and Alt+S / Alt+R shortcuts.