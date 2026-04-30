const multer = require('multer');
const path = require('path');

// Dosyaların nereye ve hangi isimle kaydedileceğini belirliyoruz
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/'); // Klasör yolunu gösteriyoruz
  },
  filename: (req, file, cb) => {
    // İsim çakışmasını önlemek için dosya adının başına o anın tarih/saat damgasını ekliyoruz
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

module.exports = upload;