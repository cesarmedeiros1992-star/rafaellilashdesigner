#!/usr/bin/env bash
# Cria um banco limpo num Postgres local, aplica stub do Supabase + migrações + seed
# e roda os testes SQL de supabase/tests/*.test.sql.
#
# Uso: PGHOST=... PGPORT=... PGUSER=postgres scripts/test-db.sh [--keep]
set -euo pipefail
cd "$(dirname "$0")/.."

DB="${TEST_DB:-lash_test}"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"

"${PSQL[@]}" -d "$DB" -f supabase/tests/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do
  echo "→ migração $(basename "$f")"
  "${PSQL[@]}" -d "$DB" -f "$f"
done
echo "→ seed"
"${PSQL[@]}" -d "$DB" -f supabase/seed.sql

fail=0
for t in supabase/tests/*.test.sql; do
  echo "→ teste $(basename "$t")"
  if ! "${PSQL[@]}" -d "$DB" -f "$t"; then fail=1; fi
done

if [[ "${1:-}" != "--keep" ]]; then :; fi
if [[ $fail -ne 0 ]]; then echo "❌ testes falharam"; exit 1; fi
echo "✅ todos os testes SQL passaram"
