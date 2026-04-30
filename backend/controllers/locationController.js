const prisma = require('../lib/prisma');

// GET /locations - Tüm lokasyonları getir
const getLocations = async (req, res) => {
  try {
    const locations = await prisma.location.findMany();
    res.status(200).json(locations);
  } catch (error) {
    console.error("GET /locations Hatası:", error);
    res.status(500).json({ error: "Lokasyonlar getirilirken hata oluştu." });
  }
};

// POST /locations - Yeni lokasyon oluştur
const createLocation = async (req, res) => {
  const { name } = req.body;

  try {
    const newLocation = await prisma.location.create({
      data: { name }
    });
    res.status(201).json(newLocation);
  } catch (error) {
    console.error("POST /locations Hatası:", error);
    res.status(500).json({ error: "Lokasyon oluşturulamadı." });
  }
};

module.exports = { getLocations, createLocation };