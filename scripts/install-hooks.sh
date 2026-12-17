#!/usr/bin/env bash
# install-hooks.sh — wire the repo's git hooks into .git/hooks (idempotent).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
mkdir -p .git/hooks
ln -sfn ../../scripts/pre-commit .git/hooks/pre-commit
chmod +x scripts/pre-commit scripts/validate.sh
echo "installed: .git/hooks/pre-commit -> scripts/pre-commit"
echo "bypass once with: git commit --no-verify"