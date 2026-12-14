#!/bin/sh
# Faz 6.3 — Günlük PostgreSQL yedeği (pg_dump, özel format, sıkıştırılmış).
# Her gün BACKUP_HOUR saatinde (konteyner saati, varsayılan TZ=Europe/Istanbul) çalışır,
# BACKUP_KEEP_DAYS günden eski yedekleri temizler. Elle yedek almak için:
#   docker compose -f docker-compose.prod.yml --env-file .env.prod exec backup /backup.sh now
set -eu

BACKUP_DIR=/backups
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
HOUR="${BACKUP_HOUR:-02}"

run_backup() {
  ts=$(date +%Y%m%d-%H%M%S)
  tmp="$BACKUP_DIR/.itasset-$ts.dump.part"
  out="$BACKUP_DIR/itasset-$ts.dump"
  # Yarım kalan dosya gerçek yedek gibi görünmesin diye önce .part adıyla yazılır
  pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -Fc -Z 6 -f "$tmp"
  mv "$tmp" "$out"
  echo "$(date -Iseconds) yedek alındı: $out ($(du -h "$out" | cut -f1))"
  # Yalnızca bu betiğin ürettiği adla eşleşen, süresi dolmuş yedekler
  find "$BACKUP_DIR" -maxdepth 1 -type f -name 'itasset-*.dump' -mtime +"$KEEP_DAYS" -print -delete
}

mkdir -p "$BACKUP_DIR"

if [ "${1:-}" = "now" ]; then
  run_backup
  exit 0
fi

echo "Yedekleme servisi başladı: her gün saat $HOUR:00, $KEEP_DAYS gün saklama."
last=""
while true; do
  today=$(date +%Y-%m-%d)
  if [ "$(date +%H)" = "$HOUR" ] && [ "$last" != "$today" ]; then
    if run_backup; then last="$today"; else echo "$(date -Iseconds) HATA: yedek alınamadı" >&2; fi
  fi
  sleep 300
done
