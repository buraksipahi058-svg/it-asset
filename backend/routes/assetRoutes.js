const express = require('express');
const router = express.Router();

const { verifyToken, isAdmin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const {
  getAllAssets,
  createAsset,
  getAssetById,
  updateAsset,
  deleteAsset,
  getAssetLogs,
  assignAsset,
  returnAsset
} = require('../controllers/assetController');

// ==========================================
// HERKESE AÇIK ROTALAR
// ==========================================
router.get('/', verifyToken, getAllAssets);
router.get('/:id', verifyToken, getAssetById);

// ==========================================
// SADECE ADMIN YETKİSİ GEREKTİREN ROTALAR
// ==========================================
// 1. ÇOKLU Fotoğraf yükleme (upload.array) içeren işlemler:
// 'mainPhoto' alanından en fazla 5, 'conditionPhoto' alanından en fazla 5 dosya gelebilir.
router.post('/', verifyToken, isAdmin, upload.array('mainPhoto', 5), createAsset);
router.put('/:id', verifyToken, isAdmin, upload.array('mainPhoto', 5), updateAsset);
router.post('/:id/assign', verifyToken, isAdmin, upload.array('conditionPhoto', 5), assignAsset);

// 2. Fotoğraf içermeyen normal işlemler:
router.delete('/:id', verifyToken, isAdmin, deleteAsset);
router.get('/:id/logs', verifyToken, isAdmin, getAssetLogs);


// TUZAK KODLAR (Hatanın kaynağını bulmak için)
console.log("1. verifyToken durumu:", typeof verifyToken);
console.log("2. isAdmin durumu:", typeof isAdmin);
console.log("3. returnAsset durumu:", typeof returnAsset);
// return asset
router.post('/:id/return', verifyToken, isAdmin, returnAsset);
module.exports = router;