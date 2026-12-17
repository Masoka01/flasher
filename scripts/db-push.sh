#!/usr/bin/env bash
# Apply an SQL file to the Supabase project via Management API.
# Usage: scripts/db-push.sh [path/to/file.sql]   (default: supabase/schema.sql)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(dirname "$SCRIPT_DIR")"
SQL_FILE="${1:-$ROOT/supabase/schema.sql}"

# Load access token from outside the repo (never commit the PAT).
if [[ -z "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
  if [[ -f "$HOME/.config/opencode/supabase.env" ]]; then
    # shellcheck disable=SC1091
    source "$HOME/.config/opencode/supabase.env"
  else
    echo "SUPABASE_ACCESS_TOKEN not set (create ~/.config/opencode/supabase.env)" >&2
    exit 1
  fi
fi

# Resolve project ref from .env.local
if [[ -f "$ROOT/.env.local" ]]; then
  set -a; source "$ROOT/.env.local"; set +a
fi
REF="${SUPABASE_PROJECT_REF:-$(sed -E 's#https://([a-z0-9]+)\.supabase\.co.*#\1#' <<< "${NEXT_PUBLIC_SUPABASE_URL:-}")}"
if [[ -z "$REF" ]]; then
  echo "Set NEXT_PUBLIC_SUPABASE_URL in .env.local or SUPABASE_PROJECT_REF" >&2
  exit 1
fi

[[ -f "$SQL_FILE" ]] || { echo "SQL file not found: $SQL_FILE" >&2; exit 1; }

echo "Applying $SQL_FILE to project $REF ..."
jq -Rs '{query: .}' "$SQL_FILE" \
  | curl -sS -f -X POST "https://api.supabase.com/v1/projects/$REF/database/query" \
    -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
    -H "Content-Type: application/json" \
    -d @- \
  | jq .
echo "OK"
