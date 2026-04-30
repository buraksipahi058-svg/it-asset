const prisma = require('../lib/prisma');


// 1. GET /user-assignments - Tüm belgeleri listeler
const getAllUserAssignments = async (req, res) => {
  try {
    const assignments = await prisma.userAssignmentDocument.findMany({
      include: {
        user: {
          select: { id: true, name: true, email: true }
        },
        _count: {
          select: { items: true } // Belgedeki kalem sayısını otomatik sayar
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.status(200).json(assignments);
  } catch (error) {
    console.error("Listeleme hatası:", error);
    res.status(500).json({ error: "Zimmet belgeleri listelenirken bir hata oluştu." });
  }
};

// 2. POST /user-assignments - Yeni belge oluşturur
const createUserAssignment = async (req, res) => {
  try {
    const { documentNo, userId, department, deliveryDate, notes } = req.body;

    // Zorunlu alan kontrolü
    if (!documentNo || !userId || !department || !deliveryDate) {
      return res.status(400).json({ error: "Lütfen zorunlu alanları (Belge No, Kullanıcı, Departman, Tarih) doldurun." });
    }

    // Kullanıcı var mı kontrol et
    const targetUser = await prisma.user.findUnique({
      where: { id: parseInt(userId) }
    });
    if (!targetUser) {
      return res.status(404).json({ error: "Seçilen kullanıcı bulunamadı." });
    }

    // Belge No benzersiz mi kontrol et
    const existingDoc = await prisma.userAssignmentDocument.findUnique({
      where: { documentNo }
    });
    if (existingDoc) {
      return res.status(400).json({ error: "Bu belge numarası zaten kullanımda." });
    }

    // Kaydı oluştur
    const newDocument = await prisma.userAssignmentDocument.create({
      data: {
        documentNo,
        userId: parseInt(userId),
        department,
        deliveryDate: new Date(deliveryDate),
        notes
      },
      include: { user: true }
    });

    res.status(201).json(newDocument);
  } catch (error) {
    console.error("Oluşturma hatası:", error);
    res.status(500).json({ error: "Zimmet belgesi oluşturulamadı." });
  }
};

// 3. GET /user-assignments/:id - Tek belge detayı
const getUserAssignmentDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const document = await prisma.userAssignmentDocument.findUnique({
      where: { id: parseInt(id) },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        },
        items: true // İçindeki tüm kalemleri (Notebook, Telefon vs.) getirir
      }
    });

    if (!document) {
      return res.status(404).json({ error: "Zimmet belgesi bulunamadı." });
    }

    res.status(200).json(document);
  } catch (error) {
    console.error("Detay hatası:", error);
    res.status(500).json({ error: "Belge detayları getirilirken bir hata oluştu." });
  }
};

// 4. DELETE /user-assignments/:id - Belgeyi siler
const deleteUserAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    // Schema'da onDelete: Cascade kullandığımız için 
    // belgeyi sildiğinde bağlı itemlar otomatik silinecektir.
    await prisma.userAssignmentDocument.delete({
      where: { id: parseInt(id) }
    });

    res.status(200).json({ message: "Zimmet belgesi ve bağlı kalemler başarıyla silindi." });
  } catch (error) {
    console.error("Silme hatası:", error);
    res.status(500).json({ error: "Belge silinirken bir hata oluştu. Veri mevcut olmayabilir." });
  }
};
// POST /user-assignments/:id/items - Belgeye yeni kalem ekler
const addItemToUserAssignment = async (req, res) => {
    try {
      const { id } = req.params; // Bu, UserAssignmentDocument id'si
      const {
        itemType,
        brandModel,
        serialNumber,
        imei,
        phoneNumber,
        description,
        purchaseDate,
        warrantyStatus
      } = req.body;
  
      // 1. Zorunlu alan kontrolü
      if (!itemType) {
        return res.status(400).json({ error: "itemType alanı zorunludur." });
      }
  
      // 2. Geçerli Tip (Type) Kontrolü
      const allowedTypes = [
        'NOTEBOOK', 'PHONE', 'SIM_CARD', 'MONITOR', 
        'ACCESSORY', 'BAG', 'KEYBOARD_MOUSE', 'OTHER'
      ];
  
      if (!allowedTypes.includes(itemType)) {
        return res.status(400).json({ error: "Invalid item type" });
      }
  
      // 3. Belge (Document) var mı kontrolü
      const document = await prisma.userAssignmentDocument.findUnique({
        where: { id: parseInt(id) }
      });
  
      if (!document) {
        return res.status(404).json({ error: "Zimmet belgesi bulunamadı." });
      }
  
      // 4. Yeni Kalemi Oluştur
      const newItem = await prisma.userAssignmentItem.create({
        data: {
          assignmentDocumentId: parseInt(id),
          itemType,
          brandModel: brandModel || null,
          serialNumber: serialNumber || null,
          imei: imei || null,
          phoneNumber: phoneNumber || null,
          description: description || null,
          purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
          warrantyStatus: warrantyStatus || null
        }
      });
  
      // 5. Oluşturulan kalemi dön
      res.status(201).json(newItem);
  
    } catch (error) {
      console.error("Kalem ekleme hatası:", error);
      res.status(500).json({ error: "Kalem eklenirken bir hata oluştu." });
    }
  };

  // DELETE /user-assignments/items/:itemId - Tek bir kalemi siler
const deleteUserAssignmentItem = async (req, res) => {
    try {
      const { itemId } = req.params;
  
      // 1. Kalem var mı kontrol et
      const item = await prisma.userAssignmentItem.findUnique({
        where: { id: parseInt(itemId) }
      });
  
      if (!item) {
        return res.status(404).json({ error: "Silinmek istenen kalem bulunamadı." });
      }
  
      // 2. Kalemi sil
      await prisma.userAssignmentItem.delete({
        where: { id: parseInt(itemId) }
      });
  
      res.status(200).json({ message: "Item deleted successfully" });
    } catch (error) {
      console.error("Kalem silme hatası:", error);
      res.status(500).json({ error: "Kalem silinirken bir hata oluştu." });
    }
  };
  
  // POST /user-assignments/items/:itemId/return - Kalem bazlı iade ve belge kontrolü
  const returnUserAssignmentItem = async (req, res) => {
    try {
      const { itemId } = req.params;
  
      // 1. Kalem var mı kontrol et
      const item = await prisma.userAssignmentItem.findUnique({
        where: { id: parseInt(itemId) }
      });
  
      if (!item) {
        return res.status(404).json({ error: "İade edilecek kalem bulunamadı." });
      }
  
      // 2. Zaten iade edilmiş mi kontrol et
      if (item.returnedAt) {
        return res.status(400).json({ message: "Item already returned" });
      }
  
      // 3. Kalemi iade alındı olarak işaretle
      const updatedItem = await prisma.userAssignmentItem.update({
        where: { id: parseInt(itemId) },
        data: { returnedAt: new Date() }
      });
  
      // ==========================================
      // 🌟 OTOMATİK BELGE KAPATMA MANTIĞI
      // ==========================================
      const documentId = item.assignmentDocumentId;
      
      // Belgeye ait TÜM kalemleri çek
      const allItems = await prisma.userAssignmentItem.findMany({
        where: { assignmentDocumentId: documentId }
      });
  
      // Eğer tüm kalemlerin returnedAt değeri doluysa (null değilse), true döner
      const isAllReturned = allItems.every(i => i.returnedAt !== null);
  
      // Tüm kalemler iade edildiyse, ana belgenin de (Zarfın) returnDate'ini doldur
      if (isAllReturned) {
        await prisma.userAssignmentDocument.update({
          where: { id: documentId },
          data: { returnDate: new Date() }
        });
      }
      // ==========================================
  
      res.status(200).json({
        message: "Item returned successfully",
        item: updatedItem
      });
  
    } catch (error) {
      console.error("Kalem iade hatası:", error);
      res.status(500).json({ error: "Kalem iade edilirken bir hata oluştu." });
    }
  };

module.exports = {
  getAllUserAssignments,
  createUserAssignment,
  getUserAssignmentDetail,
  deleteUserAssignment,
  addItemToUserAssignment,
  deleteUserAssignmentItem,
  returnUserAssignmentItem
};