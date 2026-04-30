const prisma = require('../lib/prisma');

// GET /categories - Tüm kategorileri alt kategorileriyle getir
const getCategories = async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      include: {
        children: true // Prisma hiyerarşisi: Alt kategorileri de getirir
      }
    });
    res.status(200).json(categories);
  } catch (error) {
    console.error("GET /categories Hatası:", error);
    res.status(500).json({ error: "Kategoriler getirilirken hata oluştu." });
  }
};

// POST /categories - Yeni kategori oluştur
const createCategory = async (req, res) => {
  const { name, parentId } = req.body;
  
  try {
    const newCategory = await prisma.category.create({
      data: { 
        name, 
        parentId // null gelirse ana kategori olur, id gelirse alt kategori olur
      }
    });
    res.status(201).json(newCategory);
  } catch (error) {
    console.error("POST /categories Hatası:", error);
    res.status(500).json({ error: "Kategori oluşturulamadı." });
  }
};

module.exports = { getCategories, createCategory };