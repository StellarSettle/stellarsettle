#!/usr/bin/env bash
# Validate the developer environment for StellarSettle.
#
# Checks for:
#   - rustc   >= 1.84.0
#   - cargo   (any version; rustc's cargo)
#   - stellar (Stellar CLI, any version)
#   - node    >= 22.5.0
#   - npm     (any version)
#   - docker  (optional; presence reported, not required)
#
# Exits non-zero if any required tool is missing or below the minimum version.
#
# Usage:
#   scripts/check-env.sh
#   make check-env

set -u

# ---- Minimum required versions -------------------------------------------
MIN_RUSTC="1.84.0"
MIN_NODE="22.5.0"

# ---- Colors (disabled when not a TTY) ------------------------------------
if [ -t 1 ]; then
  RED=$'\033[0;31m'
  GREEN=$'\033[0;32m'
  YELLOW=$'\033[0;33m'
  BOLD=$'\033[1m'
  RESET=$'\033[0m'
else
  RED=""; GREEN=""; YELLOW=""; BOLD=""; RESET=""
fi

# ---- Counters ------------------------------------------------------------
FAILURES=0
WARNINGS=0

ok()      { printf "  %s✓%s %-10s %s\n" "$GREEN" "$RESET" "$1" "$2"; }
warn()    { printf "  %s!%s %-10s %s\n" "$YELLOW" "$RESET" "$1" "$2"; WARNINGS=$((WARNINGS + 1)); }
fail()    { printf "  %s✗%s %-10s %s\n" "$RED" "$RESET" "$1" "$2"; FAILURES=$((FAILURES + 1)); }

# ---- Version comparison --------------------------------------------------
# Returns 0 when $1 >= $2 (both dotted numeric strings like "1.84.0").
version_ge() {
  # Use sort -V for a portable semver-ish compare.
  [ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" = "$2" ]
}

# Extract the first dotted-numeric token from a version string.
# e.g. "rustc 1.84.0 (abc 2025-01-01)" -> "1.84.0"
extract_version() {
  printf '%s\n' "$1" | grep -oE '[0-9]+(\.[0-9]+)+' | head -n1
}

check_tool() {
  # $1 = tool name, $2 = command to run for version, $3 = min version ("" = any)
  local name="$1" cmd="$2" min="${3:-}" raw ver
  if ! command -v "$name" >/dev/null 2>&1; then
    fail "$name" "not found in PATH"
    return
  fi
  raw="$($cmd 2>&1 | head -n1)"
  ver="$(extract_version "$raw")"
  if [ -z "$ver" ]; then
    warn "$name" "installed, but could not parse version ('$raw')"
    return
  fi
  if [ -n "$min" ] && ! version_ge "$ver" "$min"; then
    fail "$name" "found $ver, need >= $min"
    return
  fi
  if [ -n "$min" ]; then
    ok "$name" "$ver (>= $min)"
  else
    ok "$name" "$ver"
  fi
}

printf "%sStellarSettle environment check%s\n\n" "$BOLD" "$RESET"

# ---- Required tools ------------------------------------------------------
check_tool rustc   "rustc --version"              "$MIN_RUSTC"
check_tool cargo   "cargo --version"              ""
check_tool stellar "stellar --version"            ""
check_tool node    "node --version"               "$MIN_NODE"
check_tool npm     "npm --version"                ""

# ---- Optional tools ------------------------------------------------------
if command -v docker >/dev/null 2>&1; then
  docker_raw="$(docker --version 2>&1 | head -n1)"
  ok "docker" "$docker_raw"
else
  warn "docker" "not found in PATH (optional)"
fi

# ---- Rust wasm target ----------------------------------------------------
if command -v rustup >/dev/null 2>&1; then
  if rustup target list --installed 2>/dev/null | grep -q '^wasm32v1-none$'; then
    ok "wasm32v1-none" "target installed"
  else
    warn "wasm32v1-none" "target missing — run: rustup target add wasm32v1-none"
  fi
fi

# ---- Summary -------------------------------------------------------------
printf "\n"
if [ "$FAILURES" -gt 0 ]; then
  printf "%s%d required check(s) failed.%s Fix them before continuing.\n" "$RED" "$FAILURES" "$RESET"
  exit 1
fi
if [ "$WARNINGS" -gt 0 ]; then
  printf "%sEnvironment OK with %d warning(s).%s\n" "$YELLOW" "$WARNINGS" "$RESET"
else
  printf "%sEnvironment OK.%s\n" "$GREEN" "$RESET"
fi
exit 0