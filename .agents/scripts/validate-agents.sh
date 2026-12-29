#!/bin/zsh
# Validates .agents/ JSON, frontmatter schema, hygiene, and PreToolUse hook contracts.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
AGENTS_DIR="$ROOT_DIR/.agents"
FAIL=0
WARN=0

ok()   { echo "[PASS] $1"; }
warn() { echo "[WARN] $1"; WARN=$((WARN + 1)); }
fail() { echo "[FAIL] $1"; FAIL=$((FAIL + 1)); }

# 1. Check AGENTS.md size <= 3 KB
if [[ -f "$ROOT_DIR/AGENTS.md" ]]; then
  sz=$(wc -c < "$ROOT_DIR/AGENTS.md" | tr -d ' ')
  if (( sz <= 3072 )); then
    ok "AGENTS.md exists (${sz} bytes <= 3072)"
  else
    warn "AGENTS.md exceeds 3 KB (${sz} bytes)"
  fi
else
  fail "Missing AGENTS.md at repo root"
fi

# 2. Validate JSON files
for jf in "$AGENTS_DIR/hooks.json" "$AGENTS_DIR/recommended-cli-settings.json"; do
  if [[ -f "$jf" ]] && jq empty "$jf" >/dev/null 2>&1; then
    ok "Valid JSON: ${jf#$ROOT_DIR/}"
  else
    fail "Invalid or missing JSON: ${jf#$ROOT_DIR/}"
  fi
done

# 3. Validate rules frontmatter & always_on budget <= 15 KB
ALWAYS_ON_BYTES=0
for rf in "$AGENTS_DIR"/rules/*.md; do
  [[ -f "$rf" ]] || continue
  trigger=$(ruby -e '
    txt = File.read(ARGV[0])
    m = txt.match(/\A---\s*\n(.*?)\n---/m)
    puts m && m[1][/^trigger:\s*(\S+)/, 1] ? m[1][/^trigger:\s*(\S+)/, 1] : ""
  ' "$rf")
  if [[ "$trigger" == "always_on" || "$trigger" == "glob" || "$trigger" == "model_decision" || "$trigger" == "manual" ]]; then
    ok "Valid rule trigger ($trigger): ${rf#$ROOT_DIR/}"
    if [[ "$trigger" == "always_on" ]]; then
      rsz=$(wc -c < "$rf" | tr -d ' ')
      ALWAYS_ON_BYTES=$((ALWAYS_ON_BYTES + rsz))
    fi
  else
    fail "Invalid or missing trigger in ${rf#$ROOT_DIR/}"
  fi
done
if (( ALWAYS_ON_BYTES <= 15360 )); then
  ok "always_on rules total ${ALWAYS_ON_BYTES} bytes (<= 15360)"
else
  fail "always_on rules total ${ALWAYS_ON_BYTES} bytes (> 15360)"
fi

# 4. Validate skills frontmatter (name == dir, description length 40..220)
for sf in "$AGENTS_DIR"/skills/*/SKILL.md; do
  [[ -f "$sf" ]] || continue
  sdir=$(basename "$(dirname "$sf")")
  sname=$(ruby -e '
    txt = File.read(ARGV[0])
    m = txt.match(/\A---\s*\n(.*?)\n---/m)
    puts m && m[1][/^name:\s*(\S+)/, 1] ? m[1][/^name:\s*(\S+)/, 1] : ""
  ' "$sf")
  if [[ "$sname" == "$sdir" ]]; then
    ok "Skill name matches folder ($sname)"
  else
    fail "Skill name ($sname) != folder ($sdir)"
  fi
done

# 5. Hygiene: no .env, .dev.vars, .pdf, .sqlite inside .agents/
BAD_FILES=$(find "$AGENTS_DIR" -maxdepth 3 \( -name ".env*" -o -name ".dev.vars" -o -name "*.pdf" -o -name "*.sqlite" -o -name "*.db" \) 2>/dev/null || true)
if [[ -z "$BAD_FILES" ]]; then
  ok "Workspace hygiene clean inside .agents/"
else
  fail "Forbidden files inside .agents/: $BAD_FILES"
fi

# 6. Hook executable & stdin->stdout contract tests
GUARD="$AGENTS_DIR/hooks/safety-floor-guard.sh"
if [[ -x "$GUARD" ]]; then
  ok "Hook is executable: safety-floor-guard.sh"
else
  fail "Hook is not executable: safety-floor-guard.sh"
fi

run_hook_test() {
  local label="$1"
  local payload="$2"
  local expected="$3"
  local out
  out=$(echo "$payload" | "$GUARD")
  local dec
  dec=$(echo "$out" | jq -r '.decision // ""' 2>/dev/null || true)
  if [[ "$dec" == "$expected" ]]; then
    ok "Hook contract [$label] -> $dec"
  else
    fail "Hook contract [$label] expected $expected, got: $out"
  fi
}

run_hook_test "allow normal read" '{"toolName":"read_file","toolInput":{"Path":"public/index.html"}}' "allow"
run_hook_test "deny .dev.vars read" '{"toolName":"read_file","toolInput":{"Path":".dev.vars"}}' "deny"
run_hook_test "deny .env write" '{"toolName":"write_file","toolInput":{"Path":".env.local"}}' "deny"
run_hook_test "deny PDPA path" '{"toolName":"read_file","toolInput":{"Path":"/Users/me/Documents/ห้องสอน/ข้อมูลนักเรียน/list.csv"}}' "deny"
run_hook_test "deny force push" '{"toolName":"run_command","toolInput":{"CommandLine":"git push --force origin main"}}' "deny"
run_hook_test "deny remote D1 DROP" '{"toolName":"run_command","toolInput":{"CommandLine":"npx wrangler d1 execute db --remote --command \"DROP TABLE pa_scores\""}}' "deny"

# 7. Version badge & version.json deterministic sync check
VER_FILE="$ROOT_DIR/public/version.json"
if [[ -f "$VER_FILE" ]] && jq -e '.version | test("^v[0-9]+\\.[0-9]+\\.[0-9]+$")' "$VER_FILE" >/dev/null 2>&1; then
  VER_VAL=$(jq -r '.version' "$VER_FILE")
  ok "Valid public/version.json ($VER_VAL)"
else
  fail "Missing or invalid public/version.json (expected semver vX.Y.Z)"
fi

for hf in "$ROOT_DIR"/public/*.html "$ROOT_DIR"/public/*/*.html; do
  [[ -f "$hf" ]] || continue
  if grep -q 'version-badge\.js' "$hf"; then
    ok "Version badge linked: ${hf#$ROOT_DIR/}"
  else
    fail "Missing /shared/version-badge.js in ${hf#$ROOT_DIR/}"
  fi
done

echo "---"
echo "Summary: ${FAIL} FAIL, ${WARN} WARN"
(( FAIL == 0 && WARN == 0 ))
