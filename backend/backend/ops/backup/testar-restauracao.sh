#!/usr/bin/env bash
set -euo pipefail
umask 077

PASTA_DO_SCRIPT="$(cd "$(dirname "$0")" && pwd)"
CREDENCIAIS="${GFINANCE_BACKUP_CNF:-/etc/gfinance/backup.cnf}"
BANCO="${GFINANCE_DB_NAME:-sgf}"
PASTA="${GFINANCE_BACKUP_DIR:-/var/backups/gfinance}"
MYSQL="${MYSQL:-mysql}"
BANCO_DE_CONFERENCIA="sgf_restore_check_$(date +%Y%m%d%H%M%S)"

consultar() {
  "$MYSQL" --defaults-extra-file="$CREDENCIAIS" -N -B -e "$1" | tr -d '\r'
}

apagar_banco_de_conferencia() {
  consultar "DROP DATABASE IF EXISTS \`$BANCO_DE_CONFERENCIA\`" || true
}
trap apagar_banco_de_conferencia EXIT

ULTIMO_BACKUP="$(ls -1t "$PASTA/${BANCO}-"*.sql.gz 2>/dev/null | head -n 1 || true)"
if [[ -z "$ULTIMO_BACKUP" ]]; then
  echo "FALHOU: nenhum backup encontrado em $PASTA" >&2
  exit 1
fi

"$PASTA_DO_SCRIPT/restaurar-mysql.sh" "$ULTIMO_BACKUP" "$BANCO_DE_CONFERENCIA" > /dev/null

TABELAS_ORIGINAIS="$(consultar "SELECT table_name FROM information_schema.tables WHERE table_schema = '$BANCO' AND table_type = 'BASE TABLE' ORDER BY table_name")"
TABELAS_RESTAURADAS="$(consultar "SELECT table_name FROM information_schema.tables WHERE table_schema = '$BANCO_DE_CONFERENCIA' AND table_type = 'BASE TABLE' ORDER BY table_name")"
if [[ "$TABELAS_ORIGINAIS" != "$TABELAS_RESTAURADAS" ]]; then
  echo "FALHOU: as tabelas restauradas são diferentes das originais." >&2
  exit 1
fi

TRIGGERS_ORIGINAIS="$(consultar "SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema = '$BANCO'")"
TRIGGERS_RESTAURADOS="$(consultar "SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema = '$BANCO_DE_CONFERENCIA'")"
if [[ "$TRIGGERS_ORIGINAIS" != "$TRIGGERS_RESTAURADOS" ]]; then
  echo "FALHOU: $TRIGGERS_RESTAURADOS de $TRIGGERS_ORIGINAIS triggers restaurados." >&2
  exit 1
fi

MIGRACOES_ORIGINAIS="$(consultar "SELECT GROUP_CONCAT(version, ':', checksum ORDER BY installed_rank) FROM \`$BANCO\`.flyway_schema_history")"
MIGRACOES_RESTAURADAS="$(consultar "SELECT GROUP_CONCAT(version, ':', checksum ORDER BY installed_rank) FROM \`$BANCO_DE_CONFERENCIA\`.flyway_schema_history")"
if [[ "$MIGRACOES_ORIGINAIS" != "$MIGRACOES_RESTAURADAS" ]]; then
  echo "AVISO: o histórico do Flyway mudou desde o backup (houve migração nova)." >&2
fi

echo "Backup conferido: $(basename "$ULTIMO_BACKUP")"
printf '%-24s %10s %10s\n' "tabela" "atual" "backup"
for TABELA in $TABELAS_ORIGINAIS; do
  ATUAL="$(consultar "SELECT COUNT(*) FROM \`$BANCO\`.\`$TABELA\`")"
  RESTAURADO="$(consultar "SELECT COUNT(*) FROM \`$BANCO_DE_CONFERENCIA\`.\`$TABELA\`")"
  printf '%-24s %10s %10s\n' "$TABELA" "$ATUAL" "$RESTAURADO"
done

echo "Restauração testada com sucesso. Triggers: $TRIGGERS_RESTAURADOS."
