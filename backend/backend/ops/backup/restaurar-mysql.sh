#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo "Uso: $0 ARQUIVO_DE_BACKUP.sql.gz [BANCO_NOVO]" >&2
  echo "O banco novo não pode existir: a restauração nunca grava por cima de um banco." >&2
  exit 2
fi

ARQUIVO="$1"
BANCO_NOVO="${2:-sgf_restore_check}"
CREDENCIAIS="${GFINANCE_BACKUP_CNF:-/etc/gfinance/backup.cnf}"
MYSQL="${MYSQL:-mysql}"

if [[ ! -r "$ARQUIVO" ]]; then
  echo "Backup não encontrado: $ARQUIVO" >&2
  exit 1
fi
if [[ ! "$BANCO_NOVO" =~ ^[A-Za-z0-9_]+$ ]]; then
  echo "Nome de banco inválido: use só letras, números e _." >&2
  exit 1
fi

gzip -t "$ARQUIVO"

"$MYSQL" --defaults-extra-file="$CREDENCIAIS" \
  -e "CREATE DATABASE \`$BANCO_NOVO\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"

gzip -dc "$ARQUIVO" \
  | sed -E 's/DEFINER=`[^`]+`@`[^`]+`//g' \
  | "$MYSQL" --defaults-extra-file="$CREDENCIAIS" --default-character-set=utf8mb4 "$BANCO_NOVO"

echo "Restaurado em: $BANCO_NOVO"
