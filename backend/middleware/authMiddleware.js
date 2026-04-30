const jwt = require('jsonwebtoken');

// 1. Aşama: Kimlik Doğrulama (Token var mı?)
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: "Erişim reddedildi. Lütfen giriş yapın." });
  }

  const token = authHeader.split(' ')[1];

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET);
    req.user = verified; // { userId: 1, role: 'Admin', iat: ..., exp: ... }
    next(); 
  } catch (error) {
    res.status(403).json({ error: "Geçersiz veya süresi dolmuş token." });
  }
};

// 2. Aşama: Yetki Kontrolü (Giren kişi Admin mi?)
const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'Admin') {
    next(); // Admin ise işleme devam et
  } else {
    res.status(403).json({ error: "Bu işlem için yetkiniz bulunmamaktadır." });
  }
};

module.exports = { verifyToken, isAdmin };