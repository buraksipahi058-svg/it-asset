# IT Asset Yönetim Sistemi — Analiz, Hedef Mimari ve Yol Haritası

> Kaynak: `github.com/buraksipahi058-svg/it-asset` (`master` dalı, tek commit `0619530 init`)
> Analiz tarihi: 2026-12-14
> Not: `main` dalında yalnızca boş bir `README.md` var; bütün kod `master` dalında.

---

## 1. Mevcut Durum Özeti

| Katman | Teknoloji | Durum |
|---|---|---|
| Backend | Node.js, Express 5, CommonJS JavaScript | Çalışıyor, tek dosyada karışık kurulum |
| ORM / DB | Prisma 7 + `@prisma/adapter-pg`, PostgreSQL | Şema ile migration **uyumsuz** |
| Kimlik doğrulama | JWT (1 gün), bcryptjs | Var, ama açık uç noktalar var |
| Dosya | Multer, yerel `uploads/` klasörü | Tip ve boyut sınırı yok, git'e commit edilmiş |
| PDF | Puppeteer (her istekte yeni Chrome) | Çalışıyor ama ağır ve güvensiz |
| Frontend | React 19, Vite 8, React Router 7, Axios | Inline stil, tekrar eden kod, bir sayfa boş |
| Test / CI / Docker | — | **Yok** |
| Dokümantasyon | — | README boş |

### Mevcut özellikler
- Login (Admin / Employee rolleri)
- Demirbaş (Asset) CRUD, çoklu fotoğraf, filtreleme (ad, seri no, kullanıcı, kategori, lokasyon, durum)
- Cihaz bazlı zimmet ve iade, zimmet geçmişi, teslim fotoğrafı
- Zimmet tutanağı PDF'i (Puppeteer)
- Kullanıcı bazlı zimmet belgesi (belge + kalemler, kalem bazlı iade, tüm kalemler dönünce belge kapanır)
- Dashboard sayıları (toplam, kullanımda, depoda, arızalı, kayıp, bakımda)
- Hiyerarşik kategori, lokasyon (yalnızca listeleme ve ekleme)

---

## 2. Eksikler ve Sorunlar (önem sırasıyla)

### 🔴 Kritik — güvenlik ve veri bütünlüğü

| # | Sorun | Yer | Etki |
|---|---|---|---|
| K1 | `POST /users` ve `GET /users` **kimlik doğrulamasız** | `backend/app.js` | Herkes Admin rolüyle kullanıcı açabilir. Şifre **düz metin** kaydedilir. `GET /users` şifre hash'lerini döner. |
| K2 | `/assignments/:id/assign` ve `/assignments/:id/return` **kimlik doğrulamasız** | `routes/assignmentRoutes.js` | Herkes zimmet atayabilir veya iade alabilir. Aynı dosyada PDF rotası iki kez tanımlı. |
| K3 | Migration ile şema uyumsuz | `prisma/migrations/...init_full_schema` | Migration'da `UserAssignmentDocument/Item` tabloları yok, `mainPhoto` TEXT (şemada `String[]`). Sıfır kurulumda `migrate deploy` bozuk DB üretir; geliştirme muhtemelen `db push` ile yapılmış. |
| K4 | `PUT /assets/:id` gövdeyi olduğu gibi DB'ye yazıyor (`{...req.body}`) | `assetController.updateAsset` | Mass assignment: `assignedUserId`, `status`, `id` gibi alanlar dışarıdan değiştirilebilir. |
| K5 | Employee herhangi bir cihazı ID ile görebiliyor | `getAssetById`, `/assignments/:id/pdf` | IDOR: liste filtreli ama detay ve PDF sahiplik kontrolü yapmıyor. |
| K6 | PDF HTML şablonunda kaçış (escape) yok + `--no-sandbox` | `assignmentController.generateAssignmentPDF` | Cihaz adına/kullanıcı adına yazılan HTML/JS, sandbox'sız Chrome içinde çalışır. |
| K7 | Upload'ta tip ve boyut sınırı yok, `/uploads` herkese açık statik | `uploadMiddleware.js`, `app.js` | İstenmeyen dosya yüklenebilir, tüm fotoğraflar giriş yapmadan erişilebilir. |
| K8 | Repoda gerçek token ve test dosyaları | `giris.txt`, `backend/uploads/*`, `test.png` | JWT ve şifreler commit geçmişinde kalır. |
| K9 | Cihaz silinince zimmet geçmişi ve loglar da siliniyor | `deleteAsset` | Denetim izi (audit) kayboluyor; zimmet tutanağı olan cihaz iz bırakmadan yok olabiliyor. |

### 🟠 Yüksek — doğruluk ve mimari

| # | Sorun | Yer |
|---|---|---|
| Y1 | Zimmet mantığı **iki kez** yazılmış: `assetController.assignAsset` (transaction yok, "zaten zimmetli" kontrolü yok, log yok, debug `console.log`'lar var) kullanılıyor; `assignmentController` içindeki doğru versiyon (transaction + log) fiilen ölü kod. | controllers |
| Y2 | İki ayrı zimmet modeli birbirine bağlı değil: `AssetAssignment` (Asset'e bağlı) ve `UserAssignmentItem` (serbest metin, `assetId` yok). Aynı cihaz iki yerde farklı durumda olabilir. | schema |
| Y3 | `status`, `role`, `itemType`, `actionType` serbest `String`. Kodda `"Returned"`, `"RETURN"`, `"In Use"` karışık. | schema |
| Y4 | `AssetLog` kimin yaptığını tutmuyor (`userId` yok); create/update/delete loglanmıyor. | schema, controllers |
| Y5 | `createAsset` `purchaseDate` boşsa `null` yazıyor, şemada zorunlu → 500 hatası. Girdi doğrulama (validation) hiçbir yerde yok. | assetController |
| Y6 | Login'de kullanıcı yok → 404, şifre yanlış → 401: kullanıcı numaralandırma. Rate limit yok. | authController |
| Y7 | İki ayrı PrismaClient örneği (`app.js` ve `lib/prisma.js`), `node_modules/.prisma` yolundan import. | app.js, lib/prisma.js |
| Y8 | CORS herkese açık, `helmet` yok, port sabit (3000), `JWT_SECRET` yoksa uygulama yine açılıyor. | app.js |
| Y9 | Sayfalama (pagination) yok; tüm listeler tüm tabloyu çekiyor. | tüm listeler |
| Y10 | Puppeteer her istekte yeni tarayıcı açıyor; yük altında sunucuyu düşürür. | PDF |

### 🟡 Orta — frontend ve geliştirici deneyimi

| # | Sorun |
|---|---|
| O1 | `BACKEND_URL` 8 dosyada kopyalanmış, `http://` sabit; `.env` ve ortak API istemcisi yok. |
| O2 | Axios interceptor yok: süresi dolmuş token'da kullanıcı login'e düşmüyor. |
| O3 | `ProtectedRoute` yalnızca token varlığına bakıyor; rol ve süre kontrolü yok, Employee admin sayfalarını görüyor. |
| O4 | `CreateUserAssignment.jsx` boş (stub); asıl form `UserAssignmentsList.jsx` içinde. |
| O5 | Kategori ve lokasyon seçimi `type="number"` input ile yapılıyor (ID ezberlemek gerekiyor). |
| O6 | Tüm stiller inline; ortak bileşen, tasarım sistemi, tablo/form bileşeni yok. |
| O7 | Mesajlar İngilizce-Türkçe karışık ("Assignment failed", "Cihaz bulunamadı"). |
| O8 | Test, lint (backend), formatter, TypeScript, Docker, CI, README, `.env.example` yok. |
| O9 | Gereksiz dosyalar: `backend/index.js`, boş `backend/curl`, `api-test.http` eski (token'sız). |
| O10 | Kategori/lokasyon düzenleme-silme yok; kullanıcı yönetimi ekranı yok. |

---

## 3. Benzer Uygulamalarla Karşılaştırma

| Özellik | Snipe-IT (açık kaynak, Laravel) | GLPI (açık kaynak) | Lansweeper / Freshservice / ServiceNow ITAM | **Bu proje** |
|---|---|---|---|---|
| Asset CRUD, kategori, lokasyon | ✅ | ✅ | ✅ | ✅ (kısmi) |
| Check-out / check-in (zimmet) | ✅ kullanıcıya, lokasyona, başka asset'e | ✅ | ✅ | ✅ yalnızca kullanıcıya |
| Zimmet kabul onayı / e-imza (EULA) | ✅ | ➖ | ✅ | ❌ (yalnızca basılı PDF) |
| Asset etiketi (QR / barkod) ve etiket basımı | ✅ | ✅ | ✅ | ❌ |
| Asset tag (envanter no) otomatik numara | ✅ | ✅ | ✅ | ❌ |
| Lisanslar (yazılım, koltuk sayısı) | ✅ | ✅ | ✅ | ❌ |
| Sarf malzemesi / aksesuar / bileşen | ✅ | ✅ | ✅ | ❌ (UserAssignmentItem serbest metin) |
| Garanti, amortisman, tedarikçi, fatura | ✅ | ✅ | ✅ | ❌ |
| Bakım / arıza kayıtları | ✅ | ✅ (helpdesk) | ✅ | ❌ (yalnızca status) |
| Periyodik sayım (audit) | ✅ | ✅ | ✅ | ❌ |
| Özel alanlar (custom fields) | ✅ | ✅ | ✅ | ❌ |
| CSV/Excel içe-dışa aktarma | ✅ | ✅ | ✅ | ❌ |
| Bildirim (garanti bitişi, iade tarihi) | ✅ | ✅ | ✅ | ❌ |
| Rol / izin bazlı yetki | ✅ granüler | ✅ | ✅ | ⚠️ yalnızca Admin/Employee |
| LDAP / Azure AD / SSO | ✅ | ✅ | ✅ | ❌ |
| REST API dokümantasyonu | ✅ | ✅ | ✅ | ❌ |
| Ağ keşfi / ajan ile otomatik envanter | ❌ | ✅ (agent) | ✅ (asıl gücü) | ❌ |
| Helpdesk / ticket | ❌ | ✅ | ✅ | ❌ |

**Çıkarım:** Bu projenin doğal hedefi **Snipe-IT seviyesinde, Türkçe, zimmet tutanağı odaklı** bir ürün. GLPI/Lansweeper'ın ağ keşfi ve helpdesk tarafı ayrı ürün kapsamıdır; erken aşamada eklenmemeli.

---

## 4. Hedef Mimari

### 4.1 Genel yaklaşım: **Modüler monolit**
Mikroservis **gereksiz**. Tek backend, içeride modüllere bölünmüş; tek PostgreSQL; tek React SPA.

```
                ┌──────────────────────────────┐
                │  React SPA (Vite + TS)       │
                │  TanStack Query, RHF + Zod   │
                │  UI kit, i18n (tr)           │
                └──────────────┬───────────────┘
                               │ HTTPS /api/v1  (httpOnly cookie)
                ┌──────────────▼───────────────┐
                │  Express API (TypeScript)    │
                │  helmet · cors · rate-limit  │
                │  auth → rbac → validate(zod) │
                │  ┌────────────────────────┐  │
                │  │ modules/               │  │
                │  │  auth  users  assets   │  │
                │  │  assignments  catalog  │  │
                │  │  locations  reports    │  │
                │  │  audit  files  pdf     │  │
                │  └────────────────────────┘  │
                │  route → controller →        │
                │  service → repository(Prisma)│
                └───┬──────────────┬───────────┘
                    │              │
          ┌─────────▼───┐   ┌──────▼─────────────┐
          │ PostgreSQL  │   │ Dosya deposu        │
          │ (Prisma     │   │ local → MinIO/S3    │
          │  migrate)   │   │ (imzalı URL)        │
          └─────────────┘   └────────────────────┘
          (sonraki faz: Redis + BullMQ → PDF, e-posta, hatırlatma işleri)
```

### 4.2 Backend klasör yapısı (hedef)
```
backend/
  src/
    app.ts            # express kurulum, middleware sırası
    server.ts         # listen, graceful shutdown
    config/env.ts     # zod ile env doğrulama (JWT_SECRET yoksa başlama)
    lib/prisma.ts     # tek PrismaClient
    lib/logger.ts     # pino
    middleware/       # auth, rbac, validate, errorHandler, upload
    modules/
      assets/  { asset.routes.ts, asset.controller.ts, asset.service.ts, asset.schema.ts, asset.test.ts }
      assignments/ users/ auth/ categories/ locations/ audit/ files/ pdf/ dashboard/
  prisma/ schema.prisma, migrations/, seed.ts
  tests/
```

### 4.3 Veri modeli (hedef taslak)
- `User`: `role` → enum `Role { ADMIN, IT_STAFF, EMPLOYEE, AUDITOR }`, `department`, `isActive`, `deletedAt`
- `Asset`: `assetTag` (otomatik, benzersiz), `status` → enum `AssetStatus`, `warrantyEndDate`, `supplierId?`, `purchasePrice?`, `notes`, `deletedAt` (soft delete)
- `Assignment` (tek zimmet modeli): `assetId?` **veya** serbest kalem, `userId`, `documentId?`, `assignedById`, `assignedAt`, `expectedReturnAt?`, `returnedAt?`, `returnedById?`, `conditionOnAssign`, `conditionOnReturn`
- `AssignmentDocument`: belge no (otomatik `ZIM-2026-0001`), kullanıcı, departman, imza/kabul durumu, PDF yolu
- `AuditLog`: `entityType`, `entityId`, `action` (enum), `actorId`, `before`, `after`, `ip`, `createdAt`
- `Attachment`: `entityType`, `entityId`, `kind` (MAIN_PHOTO, CONDITION, INVOICE…), `storageKey`, `mime`, `size`
- Sonraki fazlar: `License`, `LicenseSeat`, `Consumable`, `MaintenanceRecord`, `Supplier`, `CustomField`

### 4.4 Frontend yapısı (hedef)
```
frontend/src/
  api/client.ts        # axios instance, baseURL=import.meta.env.VITE_API_URL, 401 interceptor
  api/hooks/           # TanStack Query hook'ları (useAssets, useAssignAsset…)
  features/assets/ assignments/ users/ dashboard/ auth/
  components/ui/       # Table, Form, Select, Modal, Badge…
  routes/              # role-aware ProtectedRoute
  i18n/tr.json
```

---

## 5. Yol Haritası — Adım Adım Karar Listesi

Her adım için **Öneri**: ✅ Ekle (şimdi) · 🕒 Sonra · ❌ Ekleme. Sütunu kendi kararınla güncelle; onaylanan adımları aşağıdaki prompt şablonuyla AI ajana ver.

### Faz 0 — Temizlik ve temel (1–2 gün) — **Durum: uygulandı, `chore/faz-0-temizlik` dalında, commit bekliyor** (0.1 birleştirme commit aşamasında)
| Adım | İş | Öneri |
|---|---|---|
| 0.1 | `master` → `main` birleştir, varsayılan dal `main`; `develop` dalı ve PR akışı | ✅ |
| 0.2 | `giris.txt`, `uploads/*`, `test*.png`, `index.js`, `curl` repodan çıkar, `.gitignore` güncelle | ✅ |
| 0.3 | `.env.example` (backend + frontend), README (kurulum, çalıştırma) | ✅ |
| 0.4 | Prisma migration'ı şemayla eşitle (yeni baseline migration), `seed` idempotent (`upsert`) | ✅ |
| 0.5 | ESLint + Prettier backend'e, `npm run lint` iki tarafta | ✅ |
| 0.6 | `docker-compose.yml` (postgres + backend + frontend) | ✅ |

### Faz 1 — Kritik güvenlik (2–3 gün) — **Durum: uygulandı (commit yok)**
| Adım | İş | Öneri |
|---|---|---|
| 1.1 | `/users` uçlarını Admin'e kilitle, şifreyi hash'le, `password` alanını hiçbir yanıtta döndürme | ✅ |
| 1.2 | `/assignments/:id/assign|return` rotalarını kaldır (tek kaynak), PDF'e sahiplik kontrolü | ✅ |
| 1.3 | Zod ile tüm girdileri doğrula; `updateAsset`'te izin verilen alan listesi | ✅ |
| 1.4 | `getAssetById` ve PDF için Employee sahiplik kontrolü (IDOR) | ✅ |
| 1.5 | `helmet`, CORS whitelist, `express-rate-limit` (login), tek tip login hatası | ✅ |
| 1.6 | Upload: mime/uzantı whitelist, boyut limiti, `/uploads` için auth | ✅ |
| 1.7 | PDF şablonunda HTML escape, `--no-sandbox` kaldır, tek tarayıcı örneği | ✅ |
| 1.8 | Merkezi hata yakalayıcı, `JWT_SECRET` env doğrulama | ✅ |

### Faz 2 — Veri modeli ve iş kuralları (3–5 gün) — **Durum: uygulandı (commit yok)**
| Adım | İş | Öneri |
|---|---|---|
| 2.1 | Enum'lar: `Role`, `AssetStatus`, `ItemType`, `AuditAction` | ✅ |
| 2.2 | Zimmet mantığını tek servise topla (transaction + "zaten zimmetli" kontrolü + log) | ✅ |
| 2.3 | `AuditLog`'a `actorId`, tüm CRUD'u logla | ✅ |
| 2.4 | Soft delete (`deletedAt`); zimmet geçmişi olan cihaz hard-delete edilemez | ✅ |
| 2.5 | İki zimmet modelini birleştir (`UserAssignmentItem`'a opsiyonel `assetId`) | ✅ |
| 2.6 | `assetTag` otomatik numara, belge no otomatik numara | ✅ |
| 2.7 | Sayfalama + sıralama + arama standardı (`?page&pageSize&sort`) | ✅ |

### Faz 3 — Backend mimarisi (paralel / kademeli) — **Durum: ✅ maddeler uygulandı (commit yok)**
| Adım | İş | Öneri |
|---|---|---|
| 3.1 | Katmanlı yapı: route → controller → service → Prisma | ✅ |
| 3.2 | TypeScript'e kademeli geçiş (yeni dosyalar `.ts`) | ✅ (kademeli) |
| 3.3 | Jest/Vitest + Supertest; kritik akışlara test (login, zimmet, iade) | ✅ |
| 3.4 | `pino` loglama, request-id | ✅ |
| 3.5 | OpenAPI/Swagger dokümantasyonu `/api/docs` | ✅ |
| 3.6 | `/api/v1` öneki | ✅ |
| 3.7 | Mikroservislere bölme | ❌ |
| 3.8 | GraphQL | ❌ |

### Faz 4 — Frontend profesyonelleştirme (4–6 gün) — **Durum: uygulandı, Mantine (commit yok)**
| Adım | İş | Öneri |
|---|---|---|
| 4.1 | Ortak `api/client`, `VITE_API_URL`, 401 interceptor | ✅ |
| 4.2 | Rol bazlı rota ve menü (Admin / Employee) | ✅ |
| 4.3 | UI kit seçimi (öneri: **Mantine** veya **shadcn/ui + Tailwind**) | ✅ |
| 4.4 | TanStack Query, React Hook Form + Zod | ✅ |
| 4.5 | Kategori/lokasyon/kullanıcı için dropdown; yönetim ekranları | ✅ |
| 4.6 | Tüm metinleri Türkçe ve tek kaynakta (i18n) | ✅ |
| 4.7 | Employee self-servis: "Zimmetimdeki cihazlar" sayfası | ✅ |
| 4.8 | Token'ı `httpOnly` cookie + refresh token'a taşı | 🕒 (Faz 1 sonrası) |
| 4.9 | Karanlık mod, PWA | 🕒 |

### Faz 5 — Özellikler (Snipe-IT seviyesine yaklaşma) — **Durum: ✅ maddeler uygulandı (commit yok); 🕒 maddeler karar bekliyor**
| Adım | İş | Öneri |
|---|---|---|
| 5.1 | QR kod / barkod etiketi + etiket PDF basımı, QR ile cihaz detayına gitme | ✅ |
| 5.2 | CSV/Excel içe aktarma ve dışa aktarma | ✅ |
| 5.3 | Garanti bitiş tarihi + yaklaşan bitişler dashboard'u | ✅ |
| 5.4 | Bakım / arıza kayıtları (MaintenanceRecord) | ✅ |
| 5.5 | Zimmet kabulü: çalışan sistemde "Teslim aldım" onayı (tarih, IP) | ✅ |
| 5.6 | E-posta bildirimleri (zimmet, iade hatırlatma, garanti) | 🕒 |
| 5.7 | Yazılım lisansları ve koltuk takibi | 🕒 |
| 5.8 | Sarf malzemesi / stok | 🕒 |
| 5.9 | Periyodik sayım (audit) modu — mobilde QR okutarak | 🕒 |
| 5.10 | Amortisman, fatura, tedarikçi | 🕒 |
| 5.11 | Özel alanlar (custom fields) | 🕒 |
| 5.12 | LDAP / Azure AD SSO | 🕒 (kurum ihtiyacına göre) |
| 5.13 | Ağ keşfi / ajan ile otomatik envanter | ❌ (ayrı ürün) |
| 5.14 | Helpdesk / ticket modülü | ❌ (kapsam dışı) |
| 5.15 | Çoklu şirket (multi-tenant) | ❌ (ihtiyaç doğana kadar) |

### Faz 6 — Yayına alma — **Durum: ✅ maddeler uygulandı (commit yok); CI GitHub'a push edilmeden çalıştırılmadı; 🕒 maddeler karar bekliyor**
| Adım | İş | Öneri |
|---|---|---|
| 6.1 | GitHub Actions: lint + test + build her PR'da | ✅ |
| 6.2 | Üretim Dockerfile'ları (multi-stage), reverse proxy (Caddy/Nginx) + HTTPS | ✅ |
| 6.3 | DB yedekleme (günlük `pg_dump`) | ✅ |
| 6.4 | Dosya deposunu MinIO/S3'e taşı | 🕒 |
| 6.5 | Sentry / hata izleme | 🕒 |

---

## 6. AI Ajanına Verilecek Prompt Şablonu

Her onaylanan adım için aşağıdaki şablonu doldurup ver:

```text
Proje: IT Asset Yönetim Sistemi (klasör: itassetdevam)
Önce şunları oku: AI_AJAN_YONERGELERI.md, docs/01-ANALIZ-VE-YOL-HARITASI.md, AI_AJAN_GUNLUGU.md (son 3 kayıt).

Görev: [Faz X.Y — adımın adı]
Kapsam:
- [yapılacak 1]
- [yapılacak 2]
Kapsam dışı: [dokunulmayacak şeyler]
Kabul kriterleri:
- [ölçülebilir kriter, ör. "Token'sız POST /users 401 döner"]
- Lint ve testler geçer.
Teslim:
- Değişiklikleri `feature/faz-x-y-kisa-ad` dalında yap, commit atma kararını bana bırak.
- Bitince AI_AJAN_GUNLUGU.md'ye şablona uygun kayıt ekle.
```

### Örnek — Faz 1.1
```text
Proje: IT Asset Yönetim Sistemi (klasör: itassetdevam)
Önce şunları oku: AI_AJAN_YONERGELERI.md, docs/01-ANALIZ-VE-YOL-HARITASI.md, AI_AJAN_GUNLUGU.md.

Görev: Faz 1.1 — Kullanıcı uç noktalarını güvenli hale getir
Kapsam:
- backend/app.js içindeki POST/GET /users'ı modules/users altına taşı.
- Her iki uca verifyToken + isAdmin ekle.
- POST /users şifreyi bcrypt ile hash'lesin; role yalnızca izinli değerlerden biri olsun.
- Hiçbir yanıtta password alanı dönmesin (Prisma select kullan).
Kapsam dışı: Frontend değişikliği, rol enum'u (Faz 2.1).
Kabul kriterleri:
- Token'sız istek 401, Employee token'ı 403 döner.
- Oluşturulan kullanıcının DB'deki şifresi bcrypt hash'idir.
- GET /users yanıtında password anahtarı yoktur.
Teslim: feature/faz-1-1-users-guvenlik dalı; AI_AJAN_GUNLUGU.md kaydı.
```
