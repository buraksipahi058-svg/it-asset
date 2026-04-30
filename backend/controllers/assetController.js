const prisma = require('../lib/prisma');

// ==========================================
// GET /assets - Tüm Cihazları Listele
// ==========================================
const getAllAssets = async (req, res) => {
  const { name, serialNumber, user, categoryId, status, locationId } = req.query;
  const whereClause = {};

  if (req.user && req.user.role === 'Employee') {
    whereClause.assignedUserId = req.user.userId;
  }

  if (name) whereClause.name = { contains: name, mode: 'insensitive' };
  if (serialNumber) whereClause.serialNumber = { contains: serialNumber, mode: 'insensitive' };
  if (user) {
    whereClause.assignedUser = { name: { contains: user, mode: 'insensitive' } };
  }

  if (status) whereClause.status = status;
  if (categoryId) whereClause.categoryId = parseInt(categoryId); 
  if (locationId) whereClause.locationId = parseInt(locationId);

  try {
    const assets = await prisma.asset.findMany({
      where: whereClause,
      include: { category: true, location: true, assignedUser: true },
      orderBy: { createdAt: 'desc' }
    });
    res.status(200).json(assets);
  } catch (error) {
    console.error("GET /assets Hatası:", error);
    res.status(500).json({ error: "Varlıklar getirilirken bir hata oluştu." });
  }
};

// ==========================================
// GET /assets/:id - Tekil Cihaz Getir
// ==========================================
const getAssetById = async (req, res) => {
  try {
    const { id } = req.params;
    const asset = await prisma.asset.findUnique({
      where: { id: parseInt(id) },
      include: { 
        category: true, 
        location: true, 
        assignedUser: true,
        // GÜNCELLEME: Artık take:1 veya returnedAt:null kısıtlaması yok. Tüm geçmişi kullanıcılarla çekiyoruz.
        assignments: {
          include: { user: true }, // Her zimmet kaydıyla beraber kullanıcı adını da getir
          orderBy: { assignedAt: 'desc' } // En yeni işlem en üstte görünsün
        }
      }
    });

    if (!asset) return res.status(404).json({ error: "Cihaz bulunamadı." });
    res.status(200).json(asset);
  } catch (error) {
    console.error("GET /assets/:id Hatası:", error);
    res.status(500).json({ error: "Cihaz detayı getirilirken hata oluştu." });
  }
};
// ==========================================
// POST /assets - Yeni Cihaz Ekle
// ==========================================
const createAsset = async (req, res) => {
  try {
    const { name, serialNumber, brand, model, purchaseDate, categoryId, locationId, status } = req.body;
    
    const photoUrls = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];

    const newAsset = await prisma.asset.create({
      data: {
        name,
        serialNumber,
        brand,
        model,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
        status: status || 'In Storage',
        categoryId: parseInt(categoryId),
        locationId: parseInt(locationId),
        mainPhoto: photoUrls
      }
    });
    res.status(201).json(newAsset);
  } catch (error) {
    console.error("POST /assets Hatası:", error);
    res.status(500).json({ error: "Cihaz eklenirken hata oluştu." });
  }
};

// ==========================================
// PUT /assets/:id - Cihaz Güncelle
// ==========================================
// ==========================================
// PUT /assets/:id - Cihaz Güncelle
// ==========================================
const updateAsset = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Gelen verileri alıyoruz (form alanları string gelir, bunları çevireceğiz)
    const updateData = { ...req.body };

    // Sayısal değerleri (ID'leri) ve Tarihleri Prisma'nın anlayacağı tipe çeviriyoruz
    if (updateData.categoryId) updateData.categoryId = parseInt(updateData.categoryId);
    if (updateData.locationId) updateData.locationId = parseInt(updateData.locationId);
    if (updateData.purchaseDate) updateData.purchaseDate = new Date(updateData.purchaseDate);

    // Eğer yeni bir fotoğraf yüklendiyse (Multer array kullandığımız için req.files'a bakarız)
    if (req.files && req.files.length > 0) {
      updateData.mainPhoto = req.files.map(file => `/uploads/${file.filename}`);
    }

    // Veritabanını güncelle
    const updatedAsset = await prisma.asset.update({
      where: { id: parseInt(id) },
      data: updateData
    });
    
    res.status(200).json(updatedAsset);
  } catch (error) {
    console.error("PUT /assets/:id Hatası:", error);
    res.status(500).json({ error: "Cihaz güncellenirken hata oluştu." });
  }
};
// ==========================================
// DELETE /assets/:id - Cihaz Sil (Bağlı Kayıtlarla Birlikte)
// ==========================================
const deleteAsset = async (req, res) => {
  try {
    const { id } = req.params;
    const assetId = parseInt(id);

    // 1. Adım: Önce bu cihaza bağlı olan tüm zimmet (Assignment) geçmişini sil
    await prisma.assetAssignment.deleteMany({
      where: { assetId: assetId }
    });

    // 2. Adım: Bu cihaza ait tüm hareket loglarını (AssetLog) sil
    await prisma.assetLog.deleteMany({
      where: { assetId: assetId }
    });

    // 3. Adım: Ayaklar altındaki engeller kalktığına göre artık Ana Cihazı silebiliriz!
    await prisma.asset.delete({ 
      where: { id: assetId } 
    });

    res.status(200).json({ message: "Cihaz ve tüm geçmişi başarıyla silindi." });
  } catch (error) {
    console.error("DELETE /assets/:id Hatası:", error);
    res.status(500).json({ error: "Cihaz silinirken hata oluştu." });
  }
};
// ==========================================
// GET /assets/:id/logs - Logları Getir (DÜZELTİLDİ)
// ==========================================
const getAssetLogs = async (req, res) => {
  try {
    const { id } = req.params;
    // HATA: prisma.log'du, prisma.assetLog olarak düzeltildi.
    // HATA: Şemanda AssetLog içinde "user" ilişkisi olmadığı için include: { user: true } silindi.
    const logs = await prisma.assetLog.findMany({
      where: { assetId: parseInt(id) },
      orderBy: { createdAt: 'desc' }
    });
    res.status(200).json(logs);
  } catch (error) {
    console.error("GET /assets/:id/logs Hatası:", error);
    res.status(500).json({ error: "Cihaz logları getirilirken hata oluştu." });
  }
};

// ==========================================
// POST /assets/:id/assign - Cihazı Zimmetle (HATA YAKALAMA MODU)
// ==========================================
const assignAsset = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body; 

    // AJAN 1: Multer dosyaları yakalayabilmiş mi?
    console.log("--- DEBUG BAŞLIYOR ---");
    console.log("1. req.files durumu:", req.files);

    const conditionPhotoUrls = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];

    // AJAN 2: URL listesi doğru oluşmuş mu?
    console.log("2. Oluşan URL Listesi:", conditionPhotoUrls);

    // 1. Cihazın durumunu, sahibini ve FOTOĞRAFINI güncelle
    const updatedAsset = await prisma.asset.update({
      where: { id: parseInt(id) },
      data: {
        status: 'In Use', 
        assignedUserId: parseInt(userId),
        conditionVerificationPhoto: conditionPhotoUrls // Sihirli satırımız
      }
    });

    // 2. Zimmet tablosuna kayıt at
    const newAssignment = await prisma.assetAssignment.create({
      data: {
        assetId: parseInt(id),
        userId: parseInt(userId),
        conditionPhoto: conditionPhotoUrls
      }
    });

    // AJAN 3: Veritabanı ne kaydetmiş?
    console.log("3. Asset tablosuna kaydedilen FOTO:", updatedAsset.conditionVerificationPhoto);
    console.log("--- DEBUG BİTTİ ---");

    res.status(200).json({ 
      message: "Cihaz başarıyla zimmetlendi.", 
      asset: updatedAsset,
      assignment: newAssignment
    });
  } catch (error) {
    console.error("POST /assets/:id/assign Hatası:", error);
    res.status(500).json({ error: "Cihaz zimmetlenirken hata oluştu." });
  }
};
// POST /assets/:id/return - Cihazı İade Al (DÜZELTİLDİ)
// ==========================================
const returnAsset = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Cihazın durumunu "In Storage" yap ve kullanıcı bağını kopar
    const updatedAsset = await prisma.asset.update({
      where: { id: parseInt(id) },
      data: {
        status: 'In Storage',
        assignedUserId: null
      }
    });

    // 2. AssetAssignment tablosundaki açık zimmet kaydını bul ve "returnedAt" tarihini doldur
    const lastAssignment = await prisma.assetAssignment.findFirst({
      where: { assetId: parseInt(id), returnedAt: null },
      orderBy: { assignedAt: 'desc' }
    });

    if (lastAssignment) {
      await prisma.assetAssignment.update({
        where: { id: lastAssignment.id },
        data: { returnedAt: new Date() }
      });
    }

    // 3. AssetLog tablosuna iade edildiğine dair kayıt at
    await prisma.assetLog.create({
      data: {
        assetId: parseInt(id),
        actionType: 'Returned'
      }
    });

    res.status(200).json({ message: "Cihaz başarıyla iade alındı.", asset: updatedAsset });
  } catch (error) {
    console.error("POST /assets/:id/return Hatası:", error);
    res.status(500).json({ error: "Cihaz iade alınırken hata oluştu." });
  }
};

module.exports = {
  getAllAssets,
  getAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
  getAssetLogs,
  assignAsset,
  returnAsset
};