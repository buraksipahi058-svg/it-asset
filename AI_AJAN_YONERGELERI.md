# AI Ajanları İçin Yönergeler ve Kısıtlamalar

Bu dosya, bu projede çalışan her AI ajanı (Claude Code, Cursor, Copilot, Codex vb.) için **bağlayıcıdır**.
Her görevin başında bu dosyayı, `docs/01-ANALIZ-VE-YOL-HARITASI.md` dosyasını ve `AI_AJAN_GUNLUGU.md` dosyasının son kayıtlarını oku.

---

## 1. Proje Bağlamı

- **Ürün:** Türkçe IT varlık (demirbaş) ve zimmet yönetim sistemi.
- **Backend:** Node.js + Express 5, Prisma 7 + PostgreSQL (`backend/`)
- **Frontend:** React 19 + Vite, React Router, Axios (`frontend/`)
- **Hedef mimari:** Modüler monolit (bkz. analiz dokümanı, bölüm 4).
- **Kullanıcı arayüzü dili:** Türkçe. Kod, değişken ve fonksiyon adları İngilizce.

---

## 2. Mutlak Yasaklar (ASLA)

1. **Sırları koda veya repoya koyma:** `.env`, JWT, şifre, API anahtarı, gerçek token. Örnek değerler yalnızca `.env.example` içinde ve sahte olmalı.
2. **Onaysız veri kaybı yaratma:** `prisma migrate reset`, `db push --force-reset`, `DROP`, `TRUNCATE`, `deleteMany` (filtresiz) çalıştırma. Gerekiyorsa önce sor.
3. **Var olan migration dosyalarını düzenleme.** Şema değişikliği her zaman yeni migration ile yapılır (`prisma migrate dev --name aciklayici_ad`).
4. **Git geçmişini yeniden yazma:** `push --force`, `reset --hard`, rebase ile paylaşılan dalı değiştirme yok.
5. **Doğrudan `main`'e commit/push yapma.** Her iş kendi dalında: `feature/…`, `fix/…`, `chore/…`.
6. **Kimlik doğrulamasız uç nokta ekleme.** `/auth/login` ve `/health` dışındaki her rota `verifyToken` + uygun rol kontrolü içerir.
7. **`req.body`'yi doğrudan Prisma'ya verme** (`data: req.body` veya `{...req.body}`). Önce doğrula, sonra izinli alanları seç.
8. **Yanıtta `password` alanı döndürme.**
9. **Kullanıcı girdisini HTML/PDF şablonuna kaçışsız (escape etmeden) basma.**
10. **Görev kapsamı dışına çıkma.** Fark ettiğin başka sorunları düzeltme; günlüğe "Önerilen sonraki adımlar" olarak yaz.
11. **Yeni bağımlılığı gerekçesiz ekleme.** Eklersen günlükte neden eklendiğini yaz. Ağır kütüphane (ör. ikinci bir UI kiti, ikinci bir state yöneticisi) eklenmez.
12. **Test, lint ya da hook'u atlatma** (`--no-verify`, `eslint-disable` toplu kullanım, testi silme/`skip`).
13. **Debug `console.log`'larını bırakma.** Kalıcı loglama için logger kullan.

---

## 3. Zorunlu Kurallar (HER ZAMAN)

### Backend
- Rota → controller → service → Prisma katman sırasını koru. İş kuralları service'te.
- Girdi doğrulaması Zod ile (Faz 1.3 sonrası). ID parametreleri sayıya çevrilip `NaN` kontrol edilir.
- Birden fazla tabloyu değiştiren işlemler `prisma.$transaction` içinde.
- Durum değiştiren her işlem (`create/update/delete/assign/return`) audit log'a yazılır; `actorId` = `req.user.userId`.
- Employee rolü yalnızca **kendi** zimmetindeki kayıtları görür (liste, detay, PDF).
- Hata yanıt biçimi: `{ "error": "Türkçe, kullanıcıya gösterilebilir mesaj" }`. Stack trace istemciye gitmez.
- HTTP kodları: 400 doğrulama, 401 kimlik yok, 403 yetki yok, 404 bulunamadı, 409 çakışma, 500 beklenmeyen.
- Liste uçları sayfalı: `?page=1&pageSize=20` → `{ data, total, page, pageSize }` (Faz 2.7 sonrası).

### Frontend
- API çağrıları yalnızca ortak istemci üzerinden (`src/api/client`); `BACKEND_URL` kopyalanmaz.
- Görünen tüm metinler Türkçe.
- Yeni inline stil yerine projenin seçilen UI kitini/ortak bileşenleri kullan.
- Rol gerektiren sayfa ve butonlar rol kontrolüyle gösterilir.

### Veritabanı
- Durum, rol, tip alanları enum (Faz 2.1 sonrası). Yeni serbest metin durum değeri ekleme.
- Silme işlemleri soft delete (`deletedAt`); zimmet geçmişi asla silinmez.

### Test ve doğrulama
- Her davranış değişikliği için en az bir test (test altyapısı kurulduktan sonra).
- İş bitmeden önce: `npm run lint` ve `npm test` (varsa) iki tarafta da çalıştırılır; sonuç günlüğe yazılır.
- Çalıştırılamayan doğrulama "doğrulandı" diye raporlanmaz; "doğrulanmadı" olarak yazılır.

---

## 4. Çalışma Akışı

1. Görev promptunu ve bu dosyayı oku; belirsizlik varsa **kod yazmadan önce sor**.
2. Etkilenecek dosyaları listele, kısa plan çıkar.
3. Yeni dal aç: `git checkout -b feature/faz-x-y-kisa-ad`.
4. Küçük ve odaklı değişiklik yap. Bir görev = bir konu.
5. Lint + test çalıştır.
6. `AI_AJAN_GUNLUGU.md`'ye kayıt ekle (şablon o dosyada).
7. Commit mesajı: `tip(kapsam): kısa açıklama` — ör. `fix(auth): /users uçlarına yetki kontrolü eklendi`. Commit ve push için kullanıcı onayı al.

---

## 5. Sorulması Gereken Durumlar

Aşağıdakilerde işe başlamadan kullanıcıya sor:
- Veritabanı şemasında kolon silme/yeniden adlandırma, veri dönüştürme.
- Yeni harici servis (e-posta sağlayıcı, S3, SSO) bağlama.
- Kimlik doğrulama akışını değiştirme (cookie'ye geçiş, refresh token).
- Yol haritasında ❌ veya 🕒 işaretli bir maddeye dokunma.
- Birden fazla fazı etkileyen büyük yeniden düzenleme.

---

## 6. Dosya ve Klasör Sözleşmeleri

| Yer | Amaç |
|---|---|
| `AI_AJAN_YONERGELERI.md` | Bu dosya — kurallar |
| `AI_AJAN_GUNLUGU.md` | Ajanların yaptığı işlerin özeti (yalnızca sona ekleme) |
| `docs/01-ANALIZ-VE-YOL-HARITASI.md` | Analiz, mimari, faz listesi |
| `docs/` | Diğer tasarım kararları (`docs/adr/NNN-baslik.md`) |
| `backend/prisma/migrations/` | Yalnızca yeni migration eklenir |
| `backend/uploads/` | Git'e girmez |
