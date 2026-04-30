const prisma = require('../lib/prisma');

// GET /dashboard - Özet istatistikleri getir
const getDashboardStats = async (req, res) => {
  try {
    // Promise.all kullanarak 4 sorguyu veritabanına aynı anda atıyoruz. 
    // Bu yöntem hızı 4 katına çıkarır!
    const [
      totalAssets,
      inUseCount,
      inStorageCount,
      faultyCount
    ] = await Promise.all([
      prisma.asset.count(), // Toplam cihaz
      prisma.asset.count({ where: { status: 'In Use' } }),     // Kullanımda olanlar
      prisma.asset.count({ where: { status: 'In Storage' } }), // Depoda olanlar
      prisma.asset.count({ where: { status: 'Faulty' } })      // Arızalı olanlar
    ]);

    // İsteğe bağlı olarak kayıp veya bakımdaki cihazları da ekleyebilirsin
    const lostCount = await prisma.asset.count({ where: { status: 'Lost' } });
    const maintenanceCount = await prisma.asset.count({ where: { status: 'Under Maintenance' } });

    res.status(200).json({
      totalAssets,
      inUseCount,
      inStorageCount,
      faultyCount,
      lostCount,
      maintenanceCount
    });

  } catch (error) {
    console.error("Dashboard İstatistik Hatası:", error);
    res.status(500).json({ error: "Özet veriler getirilirken bir hata oluştu." });
  }
};

module.exports = { getDashboardStats };