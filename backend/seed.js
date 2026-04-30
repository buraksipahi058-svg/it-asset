const prisma = require('./lib/prisma');
const bcrypt = require('bcryptjs');

async function main() {
  // Şifreyi hash'liyoruz (Şifrelenmiş hale getiriyoruz)
  const hashedPassword = await bcrypt.hash('123456', 10);

  // 1. Admin Kullanıcısı
  const admin = await prisma.user.create({
    data: {
      name: 'Burak Admin',
      email: 'admin@test.com',
      password: hashedPassword,
      role: 'Admin',
    },
  });

  // 2. Normal Çalışan
  const employee = await prisma.user.create({
    data: {
      name: 'Standart Çalışan',
      email: 'user@test.com',
      password: hashedPassword,
      role: 'Employee',
    },
  });

  console.log('Kullanıcılar başarıyla oluşturuldu!');
  console.log('Admin:', admin.email);
  console.log('Employee:', employee.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });