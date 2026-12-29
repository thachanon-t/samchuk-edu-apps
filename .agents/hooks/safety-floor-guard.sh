#!/bin/zsh
# PreToolUse safety floor guard for samchuk-edu-apps (Cloudflare Pages + D1)
# Always exits 0 (fail-safe contract for Antigravity workspace hooks)

set +e
INPUT=$(cat)

if ! command -v jq >/dev/null 2>&1; then
  echo '{"decision":"allow"}'
  exit 0
fi

TOOL=$(echo "$INPUT" | jq -r '.toolName // .tool_name // ""' 2>/dev/null)
ARGS_STR=$(echo "$INPUT" | jq -r '(.toolInput // .tool_input // {}) | tostring' 2>/dev/null)
CMD=$(echo "$INPUT" | jq -r '(.toolInput.CommandLine // .tool_input.CommandLine // .toolInput.command // .tool_input.command // "")' 2>/dev/null)
TARGET_PATH=$(echo "$INPUT" | jq -r '(.toolInput.Path // .tool_input.Path // .toolInput.path // .tool_input.path // "")' 2>/dev/null)

deny() {
  local reason="$1"
  jq -n --arg r "$reason" '{"decision":"deny","reason":$r}'
  exit 0
}

# 1. Block secrets & local env files (read/write/edit/command)
if [[ "$TARGET_PATH" =~ (^|/)(\.env(\..*)?|\.dev\.vars|credentials\.json|token\.json|.*\.pem|.*\.key)$ ]]; then
  deny "Blocked access to secret/env file ($TARGET_PATH) per security policy."
fi

# 2. Block PDPA / real student personal data directories
if [[ "$ARGS_STR" == *"ข้อมูลนักเรียน"* || "$ARGS_STR" == *"09 Line กลุ่ม"* ]]; then
  deny "Blocked access to PDPA-protected student personal data."
fi

# 3. Block destructive shell commands & unsafe remote D1 destructive ops
if [[ "$TOOL" == "run_command" && -n "$CMD" ]]; then
  if [[ "$CMD" =~ rm[[:space:]]+-[a-zA-Z]*r[a-zA-Z]*f[[:space:]]+(/|~|\.\.) ]]; then
    deny "Blocked destructive rm -rf targeting root, home, or parent directory."
  fi
  if [[ "$CMD" =~ (^|[[:space:]\;\&\|])sudo[[:space:]] ]]; then
    deny "Blocked sudo command inside workspace."
  fi
  if [[ "$CMD" =~ git[[:space:]]+push[[:space:]]+.*(--force|-f) ]]; then
    deny "Blocked force push to remote repository."
  fi
  if [[ "$CMD" =~ wrangler[[:space:]]+d1[[:space:]]+execute.*--remote.*(DROP|TRUNCATE|DELETE[[:space:]]+FROM) ]]; then
    deny "Blocked destructive SQL on remote D1 database; use reviewed migrations instead."
  fi
  if [[ "$CMD" =~ (cat|head|tail|less|more|grep)[[:space:]]+.*(\.env|\.dev\.vars|credentials\.json|token\.json) ]]; then
    deny "Blocked reading secret/env file via shell command."
  fi
fi

echo '{"decision":"allow"}'
exit 0
