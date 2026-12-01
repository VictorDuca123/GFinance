#!/usr/bin/env bash
set -euo pipefail
umask 077

CREDENCIAIS="${GFINANCE_BACKUP_CNF:-/etc/gfinance/backup.cnf}"
BANCO="${GFINANCE_DB_NAME:-sgf}"
PASTA="${GFINANCE_BACKUP_DIR:-/var/backups/gfinance}"
DIAS_DE_RETENCAO="${GFINANCE_BACKUP_DIAS:-7}"
MYSQLDUMP="${MYSQLDUMP:-mysqldump}"

if [[ ! "$BANCO" =~ ^[A-Za-z0-9_]+$ ]]; then
  echo "Nome de banco inválido." >&2
  exit 1
fi
if [[ ! -r "$CREDENCIAIS" ]]; then
  echo "Arquivo de credenciais não encontrado ou sem permissão de leitura: $CREDENCIAIS" >&2
  exit 1
fi

mkdir -p "$PASTA"
chmod 700 "$PASTA"

ARQUIVO="$PASTA/${BANCO}-$(date +%Y%m%d-%H%M%S).sql.gz"
PARCIAL="$ARQUIVO.parcial"
trap 'rm -f "$PARCIAL"' EXIT

"$MYSQLDUMP" --defaults-extra-file="$CREDENCIAIS" \
  --single-transaction --quick --triggers --no-tablespaces --set-gtid-purged=OFF \
  --default-character-set=utf8mb4 "$BANCO" | gzip -9 > "$PARCIAL"

gzip -t "$PARCIAL"
mv "$PARCIAL" "$ARQUIVO"

find "$PASTA" -maxdepth 1 -type f -name "${BANCO}-*.sql.gz" -mtime +"$((DIAS_DE_RETENCAO - 1))" -delete

echo "Backup concluído: $(basename "$ARQUIVO") ($(du -h "$ARQUIVO" | cut -f1))"
