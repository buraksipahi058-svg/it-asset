# IT Asset — Demirbaş ve Zimmet Yönetim Sistemi

Şirket içi IT varlıklarının (bilgisayar, telefon, monitör vb.) kaydı, çalışanlara zimmetlenmesi, iade alınması, bakım takibi ve zimmet tutanağı (PDF) üretimi için web uygulaması.

| Katman | Teknoloji |
|---|---|
| Backend | Node.js 22, TypeScript, Express 5, Prisma 7, PostgreSQL 16, zod, pino |
| Frontend | React 19, TypeScript, Vite, Mantine 8, TanStack Query, react-hook-form |
| PDF / QR / Excel | Puppeteer (Chromium), qrcode, exceljs |
| Test | Vitest + Supertest (ayrı `itasset_test` veritabanı) |
| Yayın | Docker, Caddy (otomatik HTTPS), GitHub Actions |

Yol haritası ve kararlar: [docs/01-ANALIZ-VE-YOL-HARITASI.md](docs/01-ANALIZ-VE-YOL-HARITASI.md)

## Özellikler

- Cihaz kaydı: otomatik demirbaş no (`IT-000001`), kategori/lokasyon, fotoğraf, garanti bitiş tarihi, soft delete ve geri alma
- Zimmet ve iade, çoklu kalemli zimmet tutanağı (`ZIM-2026-0001`) ve PDF çıktısı
- Çalışanın zimmeti sistemde kabul etmesi (tarih ve IP kaydı, PDF'e yansır)
- Bakım / arıza kayıtları (açıkken cihaz zimmetlenemez)
- QR kod ve A4 etiket PDF'i
- Excel/CSV içe aktarma (önizleme, satır bazlı hata, hepsi ya da hiçbiri) ve dışa aktarma
- Dashboard: durum dağılımı, garanti uyarıları, son işlemler
- Rol bazlı yetki ve denetim kaydı (kim, neyi, ne zaman, önce/sonra)

### Roller

| Rol | Yetki |
|---|---|
| `ADMIN` | Her şey; kullanıcı yönetimi, silinen kayıtları görme/geri alma |
| `IT_STAFF` | Cihaz, zimmet, bakım, içe/dışa aktarma, katalog |
| `AUDITOR` | Salt okuma, dışa aktarma ve denetim kayıtları |
| `EMPLOYEE` | Yalnızca kendi zimmetleri ve zimmet kabulü |

---

## Geliştirme — Docker ile (önerilen)

Gerekenler: [Docker Desktop](https://www.docker.com/products/docker-desktop/) çalışır durumda olmalı.

```powershell
Copy-Item .env.example .env
# .env içindeki JWT_SECRET'ı doldurun:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
docker compose up --build
```

İlk kurulumda örnek kullanıcı, kategori ve lokasyonları yükleyin (ayrı terminalde):

```powershell
docker compose exec backend npm run db:seed
```

| Servis | Adres |
|---|---|
| Uygulama | http://localhost:5173 |
| API | http://localhost:3000/api/v1 (`/health` ile kontrol) |
| API dokümantasyonu (Swagger) | http://localhost:3000/api/v1/docs |
| PostgreSQL | localhost:5432 (`.env` içindeki `POSTGRES_PORT`) |

Geliştirme hesapları (seed sonrası, yalnızca yerelde): `admin@test.com`, `it@test.com`, `auditor@test.com`, `user@test.com` — şifre `Degistir123!`.
Seed mevcut kullanıcıların şifresini değiştirmez.

Kod değişiklikleri konteynere anında yansır (`backend/src` ve `frontend/src` volume ile bağlı). Windows'ta Vite'ın değişiklikleri görmesi için compose dosyasında `VITE_USE_POLLING=true` açıktır.

---

## Geliştirme — Docker'sız

Gerekenler: Node.js 22+, PostgreSQL 14+, PDF için Chrome/Chromium (Puppeteer kendi Chrome'unu indirir).

```powershell
cd backend
Copy-Item .env.example .env      # DATABASE_URL ve JWT_SECRET'ı düzenleyin
npm install
npm run db:generate
npm run db:deploy                # migration'ları uygular
npm run db:seed                  # örnek veriler (tekrar çalıştırılabilir)
npm run dev                      # http://localhost:3000
```

```powershell
cd frontend
npm install
npm run dev                      # http://localhost:5173 (/api isteklerini backend'e iletir)
```

---

## Üretime Alma (Docker + Caddy HTTPS)

`docker-compose.prod.yml` dört servis çalıştırır: PostgreSQL, derlenmiş backend, Caddy (statik arayüz + `/api` yönlendirme + otomatik HTTPS) ve günlük yedek. Veritabanı ve backend dışarıya port açmaz ve internete çıkamaz; tek giriş noktası Caddy'dir.

1. Sunucuda Docker kurulu olmalı. Alan adının DNS kaydı sunucuyu göstermeli; 80 ve 443 portları açık olmalı (Let's Encrypt için).
2. Ayarları hazırlayın:
   ```sh
   cp .env.prod.example .env.prod   # SITE_ADDRESS, PUBLIC_APP_URL, JWT_SECRET, POSTGRES_PASSWORD
   ```
3. Başlatın (migration'lar backend açılırken otomatik uygulanır):
   ```sh
   docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
   ```
4. İlk yöneticiyi oluşturun. `.env.prod` içinde `ADMIN_EMAIL` ve en az 12 karakterlik `ADMIN_PASSWORD` dolu olmalı:
   ```sh
   docker compose -f docker-compose.prod.yml --env-file .env.prod exec backend node dist/prisma/create-admin.js
   ```
   Sonra `.env.prod` içindeki `ADMIN_PASSWORD` değerini silin. Zaten bir yönetici varsa komut hiçbir şey yapmaz. Seed üretimde çalışmaz.

İç ağda HTTPS'siz denemek için `SITE_ADDRESS=:80` ve `PUBLIC_APP_URL=http://<sunucu-ip>` kullanılabilir.

### Yedekleme

`backup` servisi her gün `BACKUP_HOUR` saatinde (varsayılan 02:00, `TZ=Europe/Istanbul`) `pg_dump` alır ve `BACKUP_KEEP_DAYS` günden (varsayılan 14) eski yedekleri siler. Yedekler `backups` volume'ündedir.

```sh
docker compose -f docker-compose.prod.yml --env-file .env.prod exec backup /backup.sh now   # elle yedek
docker compose -f docker-compose.prod.yml --env-file .env.prod exec backup ls -lh /backups
```

Geri yükleme adımları: [deploy/backup/GERI-YUKLEME.md](deploy/backup/GERI-YUKLEME.md). Yedekleri ve `uploads` volume'ünü düzenli olarak sunucu dışına kopyalayın.

### PDF ve Chromium sandbox

Docker'ın varsayılan seccomp profili Chromium'un kendi sandbox'ına izin vermediği için konteynerde `PDF_NO_SANDBOX=true` kullanılır. Risk şu önlemlerle sınırlanır: PDF şablonundaki tüm girdiler escape edilir, sayfada JavaScript kapalıdır, dış ağ istekleri engellenir ve süreç root olmayan kullanıcıyla çalışır. Daha sıkı bir kurulum için Chromium'a izin veren özel bir seccomp profili yazılıp `PDF_NO_SANDBOX=false` yapılabilir.

---

## Ortam Değişkenleri (backend)

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `DATABASE_URL` | — (zorunlu) | PostgreSQL bağlantısı |
| `JWT_SECRET` | — (zorunlu, ≥32 karakter) | Token imzası |
| `JWT_EXPIRES_IN` | `8h` | Oturum süresi |
| `CORS_ORIGINS` | `http://localhost:5173` | Virgülle ayrılmış izinli adresler |
| `PUBLIC_APP_URL` | `http://localhost:5173` | QR kodların açacağı adres |
| `TRUST_PROXY` | `0` | Önündeki proxy sayısı (üretimde 1) |
| `PDF_NO_SANDBOX` | `false` | Bkz. yukarı |
| `MAX_UPLOAD_MB` | `5` | Fotoğraf boyut sınırı |
| `LOGIN_RATE_LIMIT` | `10` | 15 dakikada IP başına giriş denemesi |
| `LOG_LEVEL` | `info` | pino log seviyesi |

---

## Komutlar

| Klasör | Komut | Açıklama |
|---|---|---|
| backend | `npm run dev` | tsx watch ile geliştirme sunucusu |
| backend | `npm test` | Vitest entegrasyon testleri (`itasset_test` DB'sini kendisi oluşturur) |
| backend | `npm run lint` / `typecheck` / `format:check` | ESLint, TypeScript, Prettier |
| backend | `npm run build` / `start` | Derleme (`dist/`) ve çalıştırma |
| backend | `npm run db:migrate` | Şema değişikliğinden yeni migration üretir |
| backend | `npm run db:deploy` | Bekleyen migration'ları uygular |
| backend | `npm run db:seed` | Geliştirme verisi |
| frontend | `npm run dev` / `build` / `lint` / `typecheck` | Vite, ESLint, TypeScript |

API'yi denemek için: [backend/api-test.http](backend/api-test.http) (VS Code REST Client eklentisi) veya Swagger.

### Sürekli Entegrasyon

[.github/workflows/ci.yml](.github/workflows/ci.yml) her push ve PR'da çalışır: backend lint, typecheck, Prettier, testler (PostgreSQL servisiyle) ve build; frontend lint, Prettier ve build; ardından üretim Docker imajlarının derlenebildiği kontrol edilir.

---

## Mevcut Veritabanını Güncelleme (önceden `db push` kullananlar)

`20261214000000_sync_schema` migration'ı, ilk migration ile şema arasındaki farkı kapatır. Veritabanınız daha önce `prisma db push` ile oluşturulduysa bu tablolar zaten vardır; o migration'ı çalıştırmak yerine uygulanmış olarak işaretleyin, sonra kalanları uygulayın:

```powershell
cd backend
npx prisma migrate resolve --applied 20261214000000_sync_schema
npx prisma migrate deploy
```

---

## Proje Yapısı

```
backend/
  src/
    app.ts, server.ts     Express uygulaması ve açılış
    config/env.ts         Ortam değişkenleri (zod ile doğrulanır)
    lib/                  Prisma, yetki tablosu, PDF, imzalı URL, denetim kaydı, sıra no
    middleware/           Kimlik doğrulama, yetki, dosya yükleme, hata yönetimi
    modules/              assets, assignments, documents, maintenance, labels,
                          transfer (içe/dışa aktarma), users, catalog, dashboard, audit, auth, files
    openapi/              Swagger tanımları
  prisma/                 schema.prisma, migration'lar, seed.ts, create-admin.ts
  tests/                  Vitest + Supertest
frontend/
  src/
    pages/                Sayfalar
    features/             Alan bileşenleri (bakım vb.)
    components/           Ortak bileşenler, yerleşim
    api/, auth/           Axios istemcisi, tipler, sorgular, oturum
    i18n/tr.ts            Türkçe metinler
  Caddyfile               Üretim web sunucusu
deploy/backup/            Yedekleme betiği ve geri yükleme rehberi
docs/                     Analiz, mimari ve yol haritası
```

---

## Katkı ve AI Ajanları

- Dallar: `main` (kararlı) ← `feature/…`, `fix/…`, `chore/…` dallarından PR ile.
- Commit mesajı: `tip(kapsam): açıklama` — ör. `fix(auth): login hata mesajı birleştirildi`.
- AI ajanları için kurallar: [AI_AJAN_YONERGELERI.md](AI_AJAN_YONERGELERI.md)
- Ajanların yaptığı işlerin özeti: [AI_AJAN_GUNLUGU.md](AI_AJAN_GUNLUGU.md)
