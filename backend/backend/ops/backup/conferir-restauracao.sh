#!/usr/bin/env bash
set -euo pipefail

PSQL="${PSQL:-psql}"
: "${CONEXAO_RESTAURADA:?Defina CONEXAO_RESTAURADA com a conexão do banco restaurado}"

no_original() {
  "$PSQL" -X -q -t -A -v ON_ERROR_STOP=1 -c "$1"
}

no_restaurado() {
  env -u PGPASSWORD -u PGSSLROOTCERT -u PGSSLMODE -u PGHOST -u PGPORT -u PGUSER -u PGDATABASE \
    "$PSQL" -X -q -t -A -v ON_ERROR_STOP=1 -d "$CONEXAO_RESTAURADA" -c "$1"
}

CONSULTA_TABELAS="SELECT string_agg(table_name, ' ' ORDER BY table_name) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
CONSULTA_TRIGGERS="SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND NOT t.tgisinternal"
CONSULTA_MIGRACOES="SELECT string_agg(version || ':' || checksum, ',' ORDER BY installed_rank) FROM flyway_schema_history"

TABELAS_ORIGINAIS="$(no_original "$CONSULTA_TABELAS")"
TABELAS_RESTAURADAS="$(no_restaurado "$CONSULTA_TABELAS")"
if [[ -z "$TABELAS_ORIGINAIS" || "$TABELAS_ORIGINAIS" != "$TABELAS_RESTAURADAS" ]]; then
  echo "FALHOU: as tabelas restauradas são diferentes das originais." >&2
  exit 1
fi

TRIGGERS_ORIGINAIS="$(no_original "$CONSULTA_TRIGGERS")"
TRIGGERS_RESTAURADOS="$(no_restaurado "$CONSULTA_TRIGGERS")"
if [[ "$TRIGGERS_ORIGINAIS" != "$TRIGGERS_RESTAURADOS" ]]; then
  echo "FALHOU: $TRIGGERS_RESTAURADOS de $TRIGGERS_ORIGINAIS triggers restaurados." >&2
  exit 1
fi

if [[ "$(no_original "$CONSULTA_MIGRACOES")" != "$(no_restaurado "$CONSULTA_MIGRACOES")" ]]; then
  echo "FALHOU: o histórico do Flyway restaurado é diferente do original." >&2
  exit 1
fi

for TABELA_OBRIGATORIA in responsavel app_users; do
  if [[ "$(no_restaurado "SELECT count(*) FROM public.$TABELA_OBRIGATORIA")" -lt 1 ]]; then
    echo "FALHOU: a tabela $TABELA_OBRIGATORIA voltou vazia." >&2
    exit 1
  fi
done

printf '%-24s %10s %10s\n' "tabela" "original" "restaurado"
for TABELA in $TABELAS_ORIGINAIS; do
  printf '%-24s %10s %10s\n' "$TABELA" \
    "$(no_original "SELECT count(*) FROM public.\"$TABELA\"")" \
    "$(no_restaurado "SELECT count(*) FROM public.\"$TABELA\"")"
done

echo "Restauração conferida: tabelas, $TRIGGERS_RESTAURADOS triggers e histórico do Flyway iguais."
