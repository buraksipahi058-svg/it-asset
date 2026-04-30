const prisma = require('../lib/prisma');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    // 1. Kullanıcıyı email ile bul
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı." });
    }

    // 2. Şifreyi doğrula
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ error: "Hatalı şifre." });
    }

    // 3. Şifre doğruysa JWT Token üret
    // Token içine kullanıcının id'sini ve rolünü koyuyoruz ki ileride frontend bunu okuyabilsin
    const token = jwt.sign(
      { userId: user.id, role: user.role }, 
      process.env.JWT_SECRET, 
      { expiresIn: '1d' } // Token 1 gün geçerli olsun
    );

    // 4. Başarılı yanıt ve token'ı dön (Şifreyi asla dönmüyoruz!)
    res.status(200).json({
      message: "Giriş başarılı!",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error("Login Hatası:", error);
    res.status(500).json({ error: "Giriş işlemi sırasında bir hata oluştu." });
  }
};

module.exports = { login };