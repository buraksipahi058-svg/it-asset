# Yedekten geri yükleme

Yedekler `backups` volume'ünde `itasset-YYYYMMDD-HHMMSS.dump` adıyla durur.
Aşağıdaki komutlarda `P="docker compose -f docker-compose.prod.yml --env-file .env.prod"` kabul edilmiştir.

```sh
# Yedekleri listele
$P exec backup ls -lh /backups

# Geri yükleme (DİKKAT: mevcut tabloların üzerine yazar)
$P exec backup /backup.sh now          # önce o anki durumun yedeğini alın
$P stop backend
$P exec backup sh -c 'pg_restore -h db -U "$PGUSER" -d "$PGDATABASE" --clean --if-exists --no-owner /backups/<dosya>.dump'
$P start backend
```

Yedekler aynı sunucuda durduğu için disk arızasına karşı korumaz. `backups` volume'ünü
düzenli olarak başka bir yere (NAS, başka sunucu) kopyalayın. Yüklenen fotoğraflar
`uploads` volume'ündedir; onu da aynı şekilde yedekleyin.
