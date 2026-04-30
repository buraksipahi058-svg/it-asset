const prisma = require('../lib/prisma');
const puppeteer = require('puppeteer');

// 1. POST /assets/:id/assign - Cihazı birine zimmetle + LOG
const assignAsset = async (req, res) => {
  // ... (Senin mevcut assignAsset kodların aynı kalıyor)
  const { id } = req.params;
  const { userId, conditionPhoto } = req.body;

  try {
    const asset = await prisma.asset.findUnique({ where: { id: parseInt(id) } });
    if (!asset) return res.status(404).json({ error: "Cihaz bulunamadı." });
    if (asset.assignedUserId) return res.status(400).json({ error: "Cihaz zaten zimmetli." });

    const result = await prisma.$transaction([
      prisma.asset.update({
        where: { id: parseInt(id) },
        data: { assignedUserId: parseInt(userId), status: "In Use" }
      }),
      prisma.assetAssignment.create({
        data: { assetId: parseInt(id), userId: parseInt(userId), conditionPhoto: conditionPhoto || "" }
      }),
      // LOG EKLEME
      prisma.assetLog.create({
        data: {
          assetId: parseInt(id),
          actionType: "ASSIGN",
          oldValue: "In Storage",
          newValue: `In Use - Assigned to User ${userId}`
        }
      })
    ]);

    res.status(200).json({ message: "Zimmetleme ve loglama başarılı.", result });
  } catch (error) {
    console.error("Assign Log Hatası:", error);
    res.status(500).json({ error: "İşlem başarısız." });
  }
};

// 2. POST /assets/:id/return - Cihazı iade al + LOG
const returnAsset = async (req, res) => {
  // ... (Senin mevcut returnAsset kodların aynı kalıyor)
  const { id } = req.params;

  try {
    const asset = await prisma.asset.findUnique({ where: { id: parseInt(id) } });
    if (!asset || !asset.assignedUserId) return res.status(400).json({ error: "Cihaz zaten boşta." });

    const activeAssignment = await prisma.assetAssignment.findFirst({
      where: { assetId: parseInt(id), returnedAt: null }
    });

    const oldUserId = asset.assignedUserId;

    await prisma.$transaction([
      prisma.assetAssignment.update({
        where: { id: activeAssignment.id },
        data: { returnedAt: new Date() }
      }),
      prisma.asset.update({
        where: { id: parseInt(id) },
        data: { assignedUserId: null, status: "In Storage" }
      }),
      // LOG EKLEME
      prisma.assetLog.create({
        data: {
          assetId: parseInt(id),
          actionType: "RETURN",
          oldValue: `In Use - User ${oldUserId}`,
          newValue: "In Storage"
        }
      })
    ]);

    res.status(200).json({ message: "İade ve loglama başarılı." });
  } catch (error) {
    console.error("Return Log Hatası:", error);
    res.status(500).json({ error: "İşlem başarısız." });
  }
};

// ==========================================
// GET /assignments/:id/pdf - Zimmet PDF İçin Veri Çekme
// ==========================================
// ==========================================
// GET /assignments/:id/pdf - HTML Template Üretme
// ==========================================
const generateAssignmentPDF = async (req, res) => {
  let browser;
  try {
    const { id } = req.params;

    // 1. Veriyi çekiyoruz (Tüm ilişkili tablolarla birlikte)
    const assignment = await prisma.assetAssignment.findUnique({
      where: { id: parseInt(id) },
      include: {
        user: true,
        asset: {
          include: {
            category: true,
            location: true
          }
        }
      }
    });

    if (!assignment) {
      return res.status(404).json({ error: "Assignment not found" });
    }

    // 2. Veri Hazırlama
    const assignedDate = new Date(assignment.assignedAt).toLocaleDateString('tr-TR');
    const returnedDate = assignment.returnedAt 
      ? new Date(assignment.returnedAt).toLocaleDateString('tr-TR') 
      : "Henüz iade edilmedi";
    
    const conditionPhotoNote = assignment.conditionPhoto 
      ? `Teslim anı durum fotoğrafı sistemde kayıtlıdır (${assignment.conditionPhoto})` 
      : "Teslim anı durum fotoğrafı sistemde kayıtlı değildir.";

    // 3. HTML Şablonu (Modern ve Resmi Görünüm)
    const htmlTemplate = `
      <!DOCTYPE html>
      <html lang="tr">
      <head>
        <meta charset="UTF-8">
        <style>
          @page { size: A4; margin: 20mm; }
          body { font-family: 'DejaVu Sans', Arial, sans-serif; color: #333; line-height: 1.5; margin: 0; }
          .header-container { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 30px; border-bottom: 2px solid #444; padding-bottom: 10px; }
          .title { text-align: center; font-size: 22px; font-weight: bold; margin-bottom: 30px; text-transform: uppercase; }
          .date-box { text-align: right; font-weight: bold; }
          
          .section-title { font-weight: bold; background: #eee; padding: 5px 10px; margin-top: 20px; border-left: 5px solid #333; }
          
          .details-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          .details-table td { padding: 8px; border: 1px solid #ddd; font-size: 14px; }
          .label { font-weight: bold; width: 30%; background: #fafafa; }
          
          .text-content { margin-top: 30px; font-size: 14px; text-align: justify; }
          .photo-note { margin-top: 15px; font-style: italic; font-size: 12px; color: #666; }
          
          .signature-section { margin-top: 60px; display: flex; justify-content: space-between; }
          .sig-box { width: 45%; text-align: center; }
          .sig-line { border-top: 1px solid #000; margin-top: 60px; padding-top: 5px; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="date-box">Tarih: ${assignedDate}</div>
        <div class="title">PERSONEL ZİMMET TUTANAĞI</div>

        <div class="section-title">MALZEME BİLGİLERİ</div>
        <table class="details-table">
          <tr><td class="label">Cinsi</td><td>${assignment.asset.category?.name || '-'}</td></tr>
          <tr><td class="label">Markası</td><td>${assignment.asset.brand}</td></tr>
          <tr><td class="label">Modeli</td><td>${assignment.asset.model}</td></tr>
          <tr><td class="label">Seri No</td><td>${assignment.asset.serialNumber}</td></tr>
          <tr><td class="label">Donanım Adı</td><td>${assignment.asset.name}</td></tr>
          <tr><td class="label">Cihaz Durumu</td><td>${assignment.asset.status}</td></tr>
          <tr><td class="label">Lokasyon</td><td>${assignment.asset.location?.name || '-'}</td></tr>
        </table>

        <div class="section-title">TESLİM ALAN PERSONEL BİLGİLERİ</div>
        <table class="details-table">
          <tr><td class="label">Ad Soyad</td><td>${assignment.user.name}</td></tr>
          <tr><td class="label">E-posta</td><td>${assignment.user.email}</td></tr>
          <tr><td class="label">İade Durumu</td><td><strong>${assignment.returnedAt ? 'İADE EDİLDİ' : 'ZİMMETLİ (Teslim Alındı)'}</strong></td></tr>
          ${assignment.returnedAt ? `<tr><td class="label">İade Tarihi</td><td>${returnedDate}</td></tr>` : ''}
        </table>

        <div class="text-content">
          Yukarıda teknik özellikleri belirtilen malzemeyi eksiksiz, çalışır durumda ve belirtilen teslim koşullarıyla teslim aldım. 
          Cihazın kullanım süresi boyunca meydana gelebilecek kullanıcı kaynaklı hasarlardan ve şirketin bilişim güvenlik politikalarına uyumdan sorumlu olduğumu kabul ederim.
        </div>

        <div class="photo-note">
          * ${conditionPhotoNote}
        </div>

        <div class="signature-section">
          <div class="sig-box">
            <p>Teslim Eden</p>
            <div class="sig-line">Ad Soyad / İmza</div>
            <p style="font-size: 12px;">Yetkili Personel</p>
          </div>
          <div class="sig-box">
            <p>Teslim Alan Personel</p>
            <div class="sig-line">${assignment.user.name}</div>
            <p style="font-size: 12px;">İmza</p>
          </div>
        </div>
      </body>
      </html>
    `;

    // 4. Puppeteer PDF Üretimi
    browser = await puppeteer.launch({ headless: "new", args: ['--no-sandbox'] });
    const page = await browser.newPage();
    await page.setContent(htmlTemplate, { waitUntil: 'networkidle0' });
    
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' }
    });

    await browser.close();

    // 5. Yanıt Gönderme
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="zimmet-formu-${id}.pdf"`,
      'Content-Length': pdfBuffer.length
    });
    res.send(pdfBuffer);

  } catch (error) {
    if (browser) await browser.close();
    console.error("PDF Export Hatası:", error);
    res.status(500).json({ error: "PDF generation failed" });
  }
};
// 3 FONKSİYONU DA EXPORT ETMEYİ UNUTMUYORUZ
module.exports = { assignAsset, returnAsset, generateAssignmentPDF };