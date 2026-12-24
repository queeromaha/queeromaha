#!/usr/bin/env bash
# Lints .github/workflows/*.yml with arbitre, pinned in mise.toml. Uses the
# correctness profile, as voidflow's site-ci.yml does for a repo without an
# arbitre config.
set -euo pipefail

# `--version`, not `command -v`: a mise shim with no version set is on PATH but fails.
if ! arbitre --version >/dev/null 2>&1; then
  echo "lint:actions: arbitre is not installed; run 'mise install'" >&2
  exit 1
fi

exec arbitre --color --profile correctness
