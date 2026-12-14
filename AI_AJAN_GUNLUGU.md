# AI Ajan Çalışma Günlüğü

Bu dosyaya her AI ajanı, bitirdiği her görevden sonra **en alta** bir kayıt ekler.
Eski kayıtlar düzenlenmez ve silinmez. Yeni bir görevden önce son 3 kayıt okunur.

## Kayıt Şablonu

```markdown
## [YYYY-AA-GG] Faz X.Y — Görev başlığı
- **Ajan / Model:** (ör. Claude Code / claude-opus-5-5)
- **Dal:** feature/...
- **Durum:** Tamamlandı | Kısmen | Bloke
- **Özet:** 1–3 cümle, ne yapıldı.
- **Değişen dosyalar:**
  - `yol/dosya.js` — ne değişti
- **Veritabanı / migration:** yok | `migrations/2026..._ad` (ne yapıyor)
- **Yeni bağımlılıklar:** yok | `paket@sürüm` — neden
- **Doğrulama:** lint ✅/❌, test ✅/❌ (komut + sonuç), elle test edilen akışlar
- **Doğrulanmayanlar / riskler:** ...
- **Önerilen sonraki adımlar:** ...
```

---

## [2026-12-14] Faz — Başlangıç analizi ve dokümantasyon
- **Ajan / Model:** Claude Code / claude-opus-5-5
- **Dal:** `master` (repo klonlandı; kod değişikliği yok)
- **Durum:** Tamamlandı
- **Özet:** `buraksipahi058-svg/it-asset` reposu `itassetdevam` klasörüne klonlandı. Kodun `main` değil `master` dalında olduğu tespit edildi. Backend ve frontend incelendi; eksikler, hedef mimari ve fazlı yol haritası yazıldı. AI ajan yönergeleri ve bu günlük oluşturuldu.
- **Değişen dosyalar:**
  - `docs/01-ANALIZ-VE-YOL-HARITASI.md` — yeni: analiz, karşılaştırma, mimari, yol haritası, prompt şablonu
  - `AI_AJAN_YONERGELERI.md` — yeni: ajan kuralları
  - `AI_AJAN_GUNLUGU.md` — yeni: bu günlük
  - `CLAUDE.md`, `AGENTS.md` — yeni: ajanları yönergelere yönlendiren kısa dosyalar
- **Veritabanı / migration:** yok
- **Yeni bağımlılıklar:** yok
- **Doğrulama:** Kod çalıştırılmadı (DB ve `.env` yok); bulgular kod okumasına dayanıyor.
- **Doğrulanmayanlar / riskler:** Migration–şema uyumsuzluğu kod okumasıyla tespit edildi, gerçek DB'de doğrulanmadı.
- **Önerilen sonraki adımlar:** Faz 0 (repo temizliği, migration baseline) → Faz 1 kritik güvenlik (özellikle K1 `/users` ve K2 `/assignments`).

## [2026-12-14] Faz 0 — Temizlik ve temel
- **Ajan / Model:** Claude Code / claude-opus-5-5
- **Dal:** `chore/faz-0-temizlik` (`master`'dan açıldı; henüz commit yok)
- **Durum:** Kısmen — 0.2–0.6 tamamlandı; 0.1 (`main` ile birleştirme) commit aşamasına bırakıldı
- **Özet:** Hassas ve gereksiz dosyalar repodan çıkarıldı, kök `.gitignore`/`.gitattributes` eklendi. `.env.example` dosyaları ve README yazıldı. Migration–şema farkını kapatan yeni migration eklendi, seed idempotent yapıldı. Backend'e ESLint + Prettier, projeye Dockerfile'lar ve `docker-compose.yml` eklendi.
- **Değişen dosyalar:**
  - Silinen: `giris.txt` (eski JWT içeriyordu), `backend/index.js`, `backend/curl`, `backend/test.png`, `backend/test1.png`
  - Takipten çıkarılan (yerelde duruyor): `backend/uploads/*.png` → `backend/uploads/.gitkeep`
  - `.gitignore`, `.gitattributes` — yeni (kök)
  - `.env.example`, `backend/.env.example`, `frontend/.env.example` — yeni
  - `README.md` — kurulum, komutlar, yapı
  - `backend/api-test.http` — login'den otomatik token alan REST Client dosyası
  - `backend/prisma/migrations/20261214000000_sync_schema/migration.sql` — yeni
  - `backend/seed.js` — `upsert` ile idempotent, örnek kategori/lokasyon, üretimde çalışmaz
  - `backend/package.json` — lint/format/db scriptleri; devDeps
  - `backend/eslint.config.js`, `.prettierrc.json`, `.prettierignore` — yeni
  - `backend/Dockerfile`, `frontend/Dockerfile`, `.dockerignore`'lar, `docker-compose.yml` — yeni
- **Veritabanı / migration:** `20261214000000_sync_schema` — fotoğraf kolonlarını TEXT→TEXT[] (veri korunarak), `UserAssignmentDocument` ve `UserAssignmentItem` tablolarını ekler. `db push` ile kurulmuş DB'lerde `prisma migrate resolve --applied` ile işaretlenmeli (README'de).
- **Yeni bağımlılıklar:** (dev) `eslint@9`, `@eslint/js@9`, `globals`, `prettier`, `eslint-config-prettier` — Faz 0.5 için
- **Doğrulama:**
  - `prisma validate` ✅
  - Backend `npm run lint` ✅ (0 hata, 1 uyarı: `authMiddleware.js:17` kullanılmayan `error`)
  - `docker compose config` ✅ (JWT_SECRET yokken bilinçli olarak hata veriyor)
  - Frontend `npm run lint` ❌ 9 hata, 3 uyarı — önceden var olan sorunlar, Faz 4'te ele alınacak
- **Doğrulanmayanlar / riskler:**
  - Docker daemon kapalıydı: imajlar build edilmedi, compose ayağa kaldırılmadı.
  - Yeni migration gerçek PostgreSQL'e uygulanmadı; `migrate diff --from-migrations` ile boş fark kontrolü yapılamadı (shadow DB gerekiyor).
  - Prettier mevcut koda toplu uygulanmadı (`format:check` mevcut dosyalarda başarısız olur); büyük diff yaratmamak için ayrı commit önerilir.
  - `giris.txt` içindeki JWT ve `uploads` fotoğrafları git geçmişinde duruyor. Token'ın süresi dolmuş, ama yayındaki `JWT_SECRET` değiştirilmeli.
- **Önerilen sonraki adımlar:** Docker Desktop açılıp `docker compose up --build` ile doğrulama → commit + `main` birleştirme (0.1) → Faz 1.

## [2026-12-14] Faz 0 — Docker ile doğrulama
- **Ajan / Model:** Claude Code / claude-opus-5-5
- **Dal:** `chore/faz-0-temizlik` (commit yok)
- **Durum:** Tamamlandı
- **Özet:** Faz 0 kaydındaki "doğrulanmayanlar" Docker üzerinde test edildi.
- **Değişen dosyalar:** yok (yerelde git'e girmeyen kök `.env` oluşturuldu: rastgele `JWT_SECRET`)
- **Doğrulama:**
  - `docker compose build` ✅ (backend + frontend imajları)
  - `docker compose up` ✅ — sıfır DB'ye iki migration sorunsuz uygulandı
  - `prisma migrate diff --from-config-datasource --to-schema` ✅ boş fark (migration'lar şemayla birebir)
  - `npm run db:seed` iki kez ✅ (idempotent)
  - API duman testi 15/15 ✅: health, login, kategori/lokasyon, foto yüklemeli asset oluşturma, foto servis, zimmet, detay, PDF (Chromium, %PDF), iade, dashboard, kullanıcı zimmet belgesi + kalem + kalem iadesiyle belge kapanması, silme
  - Tarayıcı ✅: http://localhost:5173 login → dashboard
- **Doğrulanmayanlar / riskler:** Prettier toplu format ve 0.1 `main` birleştirmesi hâlâ commit aşamasını bekliyor.
- **Önerilen sonraki adımlar:** Faz 1.

## [2026-12-14] Faz 1–5 — Güvenlik, veri modeli, backend mimarisi, frontend, özellikler
- **Ajan / Model:** Claude Code / claude-opus-5-5
- **Dal:** `chore/faz-0-temizlik` (kullanıcı kararı: commit yok)
- **Durum:** Tamamlandı (yalnızca ✅ maddeler; 🕒 maddeler yapılmadı)
- **Özet:**
  - **Faz 1 (güvenlik):** Login ve health dışındaki tüm uçlar kimlik doğrulamalı; izin tablosuna dayalı RBAC (ADMIN, IT_STAFF, AUDITOR, EMPLOYEE). bcrypt 12, şifre hiçbir yanıtta yok. Login rate limit ve zamanlama saldırısına karşı sahte hash. helmet, CORS listesi, zod ile env doğrulama. Dosyalar imzalı URL ile servis ediliyor; yüklemelerde magic-byte kontrolü yapılıyor. PDF şablonları escape ediliyor; Chromium'da JS kapalı ve ağ istekleri engelli.
  - **Faz 2 (veri modeli):** Rol, durum ve kalem tipi enum'a çevrildi. Soft delete, AuditLog (önce/sonra, IP) ve atomik Sequence (IT-000001, ZIM-YYYY-NNNN) eklendi. Çift zimmete karşı koşullu güncelleme yapılıyor. Migration veriyi koruyarak dönüştürüyor; eski formatlı veriyle test edildi.
  - **Faz 3 (mimari):** TypeScript modüler monolit, `/api/v1`, zod doğrulama, merkezi hata yönetimi, pino logları (request id), OpenAPI/Swagger (`/api/v1/docs`), sayfalama. Vitest + supertest entegrasyon testleri ayrı `itasset_test` DB'sinde.
  - **Faz 4 (frontend):** TypeScript + Mantine 8 + TanStack Query + react-hook-form/zod. Role göre menü, URL'de tutulan filtreler, Türkçe metinler tek dosyada.
  - **Faz 5:**
    - QR kod ve 3x8 A4 etiket PDF'i.
    - Excel/CSV içe aktarma: önce önizleme, hepsi ya da hiçbiri, satır bazlı hata raporu; isteğe bağlı eksik kategori/lokasyon oluşturma.
    - Excel/CSV dışa aktarma: liste filtreleriyle.
    - Garanti bitiş tarihi ve dashboard uyarıları.
    - Bakım/arıza kayıtları: açıkken cihaz bakımda; zimmet, silme ve durum değişikliği engelli.
    - Çalışanın zimmeti elektronik kabulü: tarih ve IP kaydı, PDF'e yansır.
- **Önemli dosyalar:** `backend/src/**` (tamamı TS), `backend/tests/**`, `backend/prisma/migrations/20261214010000_faz2_domain_model`, `20261214020000_faz5_features`, `frontend/src/**`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/Caddyfile`, `docker-compose.yml`
- **Yeni bağımlılıklar:**
  - Backend: zod 4, helmet, express-rate-limit, pino/pino-http, zod-to-openapi, swagger-ui-express, qrcode, exceljs, tsx/typescript, vitest/supertest.
  - Frontend: Mantine, TanStack Query, react-hook-form, zod, tabler icons, dayjs.
- **Doğrulama:**
  - Backend `tsc` ✅, `eslint` ✅, `prettier --check` ✅, `vitest` 59/59 ✅ (9 dosya).
  - Frontend `tsc` ✅, `eslint` ✅ (0 hata/uyarı), `vite build` ✅.
  - Faz 2 ve 5 migration'ları Docker DB'ye uygulandı ✅; şemayla fark boş ✅.
  - Docker'da uçtan uca duman testi 15/15 ✅: giriş, cihaz, QR, etiket PDF, garanti, bakım aç/kapat, zimmet, kabul, zimmet PDF, Excel, yetki, iade, OpenAPI.
  - Tarayıcıda cihaz detayı (QR, kabul rozeti), içe/dışa aktar sayfası ✅.
- **Doğrulanmayanlar / riskler:**
  - **Chromium sandbox:** Docker'ın varsayılan seccomp profili izin vermediği için konteynerde `PDF_NO_SANDBOX=true` kullanılıyor. Risk; JS kapalı, ağ engelli, girdi escape edilmiş ve root olmayan kullanıcı ile sınırlandı. Daha sıkı istenirse özel bir seccomp profili gerekir.
  - **Docker DB'deki eski kullanıcılar:** `admin@test.com` ve `user@test.com` eski seed'den kaldı; şifreleri `Degistir123!` değil. Seed mevcut kullanıcının şifresini değiştirmez.
  - **Elle UI testi:** Kullanıcılar, katalog ve belge sayfaları tarayıcıda tek tek tıklanarak test edilmedi; sadece derleme ve API testleri var.
  - **Kod bölme:** Frontend paketi tek parça (>500 kB uyarısı); kod bölme yapılmadı.
- **Önerilen sonraki adımlar:** Faz 6 (CI, üretim compose, Caddy HTTPS, yedekleme). Ardından README ve `api-test.http` güncellemesi, commit ve `main` birleştirmesi (kullanıcı onayıyla).

## [2026-12-14] Düzeltme — Girişten sonra login ekranında kalma
- **Ajan / Model:** Claude Code / claude-opus-5-5
- **Dal:** `chore/faz-0-temizlik` (commit yok)
- **Durum:** Tamamlandı
- **Özet:** Login isteği 200 dönüyordu ama arayüz login ekranında kalıyordu. Kullanıcı bildirdi.
  - **Neden:** `AuthContext` token durumunu yalnızca ilk render'da `localStorage`'dan okuyordu. Ayrıca `qc.clear()` 'me' sorgusunun gözlemcisini kopardığı için `setQueryData` arayüze ulaşmıyordu.
  - **Çözüm:** Token durumu React state'ine alındı. Girişte cache'te 'me' dışındaki sorgular siliniyor.
  - **Ek sorun:** Docker'da (Windows volume) Vite dosya değişikliklerini görmüyordu. `VITE_USE_POLLING=true` ile yoklama açıldı.
- **Değişen dosyalar:** `frontend/src/auth/AuthContext.tsx`, `frontend/vite.config.ts`, `docker-compose.yml`
- **Doğrulama:** Temiz `localStorage` ile tarayıcıda giriş yapıldı; dashboard'a yönlendirdi ✅. `tsc` ✅, `eslint` ✅.
- **Not:** Önceki testlerde girişten sonra doğrudan URL'ye gidildiği için (sayfa yeniden yüklendi) hata görülmemişti.

## [2026-12-14] Bakım — Docker DB test şifreleri sıfırlandı
- **Ajan / Model:** Claude Code / claude-opus-5-5
- **Durum:** Tamamlandı (kullanıcı isteğiyle)
- **Özet:** Yerel Docker veritabanında `admin@test.com` ve `user@test.com` şifreleri `Degistir123!` yapıldı (bcrypt 12). Başka veriye dokunulmadı.
- **Doğrulama:** Dört test hesabıyla login 200 ✅.

## [2026-12-14] Faz 6 — Yayına alma (✅ maddeler)
- **Ajan / Model:** Claude Code / claude-opus-5-5
- **Dal:** `chore/faz-0-temizlik` (commit yok, kullanıcı kararı)
- **Durum:** Tamamlandı; CI GitHub'da henüz çalışmadı
- **Özet:**
  - **6.1 CI:** `.github/workflows/ci.yml` — backend (lint, typecheck, Prettier, Vitest + PostgreSQL servisi, build), frontend (lint, Prettier, build), ardından üretim Docker imajlarının derlenmesi.
  - **6.2 Üretim:** `docker-compose.prod.yml` — db + backend (prod target) + web (Caddy: SPA, `/api` yönlendirme, otomatik HTTPS, güvenlik başlıkları) + backup. db/backend dış porta açık değil ve `internal` ağda (internete çıkamaz). `TRUST_PROXY=1`. `.env.prod.example` eklendi; `.gitignore` bunu dışarıda bırakmayacak şekilde güncellendi.
  - **İlk yönetici:** Seed üretimde çalışmadığı için `prisma/create-admin.ts` (derlenip `dist/prisma/create-admin.js`) eklendi. Şifre ortam değişkeninden okunur (≥12 karakter); zaten aktif ADMIN varsa hiçbir şey yapmaz.
  - **6.3 Yedek:** `deploy/backup/backup.sh` — her gün `BACKUP_HOUR` saatinde `pg_dump -Fc`, önce `.part` adıyla yazar, `BACKUP_KEEP_DAYS` günden eski `itasset-*.dump` dosyalarını temizler; `now` argümanıyla elle çalışır. Geri yükleme rehberi `deploy/backup/GERI-YUKLEME.md`.
  - **Belgeler:** README baştan yazıldı (roller, `/api/v1`, Swagger, dev şifresi, üretim, yedek, sandbox notu, env tablosu, CI). `backend/api-test.http` `/api/v1` yollarına ve yeni uçlara göre güncellendi.
- **Doğrulama:**
  - Üretim yığını ayrı proje adıyla (`itasset-prodtest`, 8080 portu, `SITE_ADDRESS=:80`) build edilip çalıştırıldı ✅: backend healthy, migration'lar uygulandı.
  - Caddy üzerinden: SPA ve derin link fallback ✅, `/health` ✅, güvenlik başlıkları ✅, token'sız 401 ✅, login ✅, cihaz oluşturma ✅, etiket PDF (prod Chromium) ✅, QR ✅, Excel ✅, denetim kaydında gerçek istemci IP'si ✅.
  - create-admin: ilk çalıştırmada oluşturdu, ikincide işlem yapmadı ✅.
  - Yedek al → veriyi değiştir → `pg_restore` → veri geri geldi ✅. Saklama: eski tarihli dump silindi, ilgisiz dosya kaldı ✅.
  - Backend konteynerinden internete erişim engelli ✅; db portu dışarıda açık değil ✅.
  - Tarayıcıda prod arayüzde giriş → dashboard ✅.
  - Backend lint ✅, tsc ✅, build ✅; backend ve frontend `prettier --check` ✅; CI YAML ayrıştırıldı ✅.
  - Test yığını ve volume'leri kaldırıldı; geliştirme yığını çalışmaya devam ediyor.
- **Doğrulanmayanlar / riskler:**
  - GitHub Actions gerçekten çalıştırılmadı (push yok). İlk çalıştırmada runner farkları (ör. Puppeteer Chrome indirme) çıkabilir.
  - Gerçek alan adıyla Let's Encrypt sertifikası alınması denenmedi (yerelde `:80` ile test edildi).
  - Yedekler aynı sunucuda; sunucu dışına kopyalama kurulumu kullanıcıya bırakıldı.
- **Önerilen sonraki adımlar:** Kullanıcı onayıyla commit ve `main` birleştirmesi (0.1), push sonrası CI'ın izlenmesi; 🕒 maddeler (e-posta bildirimleri, lisans takibi, SSO, S3/MinIO, Sentry, cookie tabanlı oturum) için karar.

## [2026-12-14] Faz 0.1 — Commit ve main birleştirmesi
- **Ajan / Model:** Claude Code / claude-opus-5-5
- **Durum:** Tamamlandı (kullanıcı onayıyla); push yapılmadı
- **Özet:**
  - Faz 0–6 değişiklikleri `chore/faz-0-temizlik` dalında tek commit olarak kaydedildi (`a3325ba`).
  - `main` (yalnızca boş README) ile `master` geçmişi ilişkisizdi; `--allow-unrelated-histories` ile birleştirildi (`837473a`). README çakışmasında chore sürümü alındı.
  - Yüklenen fotoğraflar git'ten çıkarıldı, diskte duruyor.
- **Doğrulama:** Commit öncesi gizli bilgi taraması temiz; `.env`, `dist`, `node_modules` commit'e girmedi ✅. Birleştirme sonrası `main` ile chore dalı arasında fark yok ✅.
- **Sonraki adımlar:** Kullanıcı onayıyla `main`'i GitHub'a push etmek ve ilk CI çalışmasını izlemek; varsayılan dal zaten `main`. `master` dalının silinmesi ayrıca kullanıcıya sorulmalı.
