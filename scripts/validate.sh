#!/usr/bin/env bash
# validate.sh — automatable parts of the AGENTS.md validation checklist.
#
# Run manually anytime, or install as a pre-commit hook via
# scripts/install-hooks.sh (blocks commits when validation fails).
#
# Covered: rule 1 (tests), 2 (secrets/PII), 3 (branding), 4 (dependencies),
# 5-6 (layout/discovery structure), 7 (changelog version match).
# Rules 8-10 (docs wording, macOS no-op review, human approval) stay manual.
set -uo pipefail

cd "$(git rev-parse --show-toplevel)" || exit 1

failures=0
pass() { printf '  ok    %s\n' "$1"; }
fail() { printf '  FAIL  %s\n' "$1" >&2; failures=$((failures + 1)); }

# -----------------------------------------------------------------------------
# 1. Unit tests (rule 1)
# -----------------------------------------------------------------------------
echo "== 1. unit tests =="
test_out=$(node --test extensions/*/test/*.test.ts 2>&1)
test_rc=$?
if [ $test_rc -eq 0 ]; then
	printf '%s\n' "$test_out" | grep -E '^# (tests|pass|fail)' | sed 's/^/  /'
	pass "unit tests"
else
	printf '%s\n' "$test_out" | tail -30 >&2
	fail "unit tests"
fi

# -----------------------------------------------------------------------------
# 2. Secrets & PII scan (rule 2) — tracked files; high-signal patterns only
# -----------------------------------------------------------------------------
echo "== 2. secrets & PII scan =="
secret_hits=$(git grep -I -n -E \
	-e '-----BEGIN [A-Z ]*PRIVATE KEY-----' \
	-e 'AKIA[0-9A-Z]{16}' \
	-e '(ghp|gho|ghs|ghu)_[A-Za-z0-9]{36}' \
	-e 'sk-[A-Za-z0-9_-]{20,}' \
	-e 'xox[baprs]-[A-Za-z0-9-]{10,}' \
	-e "(api[_-]?key|apikey|secret|password|passwd|token)[[:space:]]*[:=][[:space:]]*[\"']?[A-Za-z0-9+/_=-]{20,}" \
	-e '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' \
	-e '/Users/[a-z][a-z0-9_-]+/' \
	-- . ':(exclude)scripts/validate.sh')
if [ -z "$secret_hits" ]; then
	pass "no secrets/PII patterns in tracked files"
else
	printf '%s\n' "$secret_hits" >&2
	fail "secrets/PII patterns found — review (AGENTS.md rule 2)"
fi

# -----------------------------------------------------------------------------
# 3. Personal branding (rule 3) — handle only inside repo/install URLs.
#    Owner is derived from the git remote, never hardcoded.
# -----------------------------------------------------------------------------
echo "== 3. personal branding =="
owner=$(git remote get-url origin 2>/dev/null | sed -E 's#.*github\.com[/:]([^/]+)/[^/]+.*#\1#')
if ! printf '%s' "$owner" | grep -qE '^[A-Za-z0-9-]+$'; then
	pass "skipped (no GitHub owner derivable from remote)"
else
	brand_hits=$(git grep -n "$owner" -- . | grep -v "github\.com/$owner" || true)
	if [ -z "$brand_hits" ]; then
		pass "handle appears only in repo/install URLs"
	else
		printf '%s\n' "$brand_hits" >&2
		fail "handle outside repo URLs — rewrite in first person (AGENTS.md rule 3)"
	fi
fi

# -----------------------------------------------------------------------------
# 4. Dependencies (rule 4) — zero runtime deps; host imports must name
#    real host packages (pi resolves them at runtime; never listed in deps)
# -----------------------------------------------------------------------------
echo "== 4. dependencies =="
node --input-type=module -e '
import { readFileSync } from "node:fs";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const deps = Object.keys(pkg.dependencies ?? {});
const badPeers = Object.entries(pkg.peerDependencies ?? {}).filter(([, v]) => v !== "*");
if (deps.length || badPeers.length) {
	console.error("  FAIL  dependencies declared: " + JSON.stringify({ dependencies: deps, badPeerDependencies: badPeers }));
	process.exit(1);
}
' && pass "zero runtime dependencies" || fail "dependency rules (AGENTS.md rule 4)"

bad_host=$(git grep -h -E 'from "@earendil-works/' -- extensions | grep -v -E '@earendil-works/(pi-coding-agent|pi-agent-core|pi-ai|pi-tui)' || true)
if [ -z "$bad_host" ]; then
	pass "host imports reference real host packages"
else
	printf '%s\n' "$bad_host" >&2
	fail "host imports must reference @earendil-works/pi-* packages (AGENTS.md rule 4)"
fi

# -----------------------------------------------------------------------------
# 5. Layout & discovery structure (rules 5-6)
# -----------------------------------------------------------------------------
echo "== 5. layout & discovery =="
for d in extensions/*/; do
	if [ -f "${d}index.ts" ]; then pass "extension ${d}"; else fail "missing ${d}index.ts (one-level rule)"; fi
done
stray=$(find extensions -maxdepth 1 -type f \( -name '*.ts' -o -name '*.js' \) 2>/dev/null)
if [ -z "$stray" ]; then pass "no entry points directly under extensions/"; else fail "stray entry points: $stray"; fi

for d in skills/*/; do
	f="${d}SKILL.md"
	if [ ! -f "$f" ]; then
		fail "missing $f"
	elif head -12 "$f" | grep -q '^name:' && head -12 "$f" | grep -q '^description:'; then
		pass "skill ${d}"
	else
		fail "$f missing name/description frontmatter"
	fi
done

bad_prompts=$(find prompts -mindepth 1 \( -type d -o -type f ! -name '*.md' \) 2>/dev/null; find prompts -mindepth 2 -type f 2>/dev/null)
if [ -z "$bad_prompts" ]; then
	pass "prompts/ holds direct .md children only"
else
	fail "prompts/ must hold direct .md children only (they become stray templates): $bad_prompts"
fi

# -----------------------------------------------------------------------------
# 6. Changelog version match (rule 7) — pi shows the entry only for the
#    version in package.json
# -----------------------------------------------------------------------------
echo "== 6. changelog version =="
ver=$(node --input-type=module -e 'import { readFileSync } from "node:fs"; process.stdout.write(JSON.parse(readFileSync("package.json", "utf8")).version)')
if grep -qE "^## \[$ver\]|^## $ver" CHANGELOG.md 2>/dev/null; then
	pass "CHANGELOG.md has an entry for $ver"
else
	fail "CHANGELOG.md has no '## [$ver]' entry (pi matches headings against package.json version)"
fi

# -----------------------------------------------------------------------------
echo
if [ "$failures" -eq 0 ]; then
	echo "validation passed"
	exit 0
fi
echo "validation FAILED ($failures check(s)) — do not commit; see AGENTS.md" >&2
exit 1