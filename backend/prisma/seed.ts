import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../src/lib/prisma';

/**
 * Geliştirme ortamı başlangıç verisi. upsert sayesinde tekrar çalıştırılabilir.
 * Şifreler yalnızca geliştirme içindir; üretimde seed çalışmaz.
 */
export const DEV_PASSWORD = 'Degistir123!';

const users = [
  {
    name: 'Sistem Yöneticisi',
    email: 'admin@test.com',
    role: Role.ADMIN,
    department: 'Bilgi İşlem',
  },
  { name: 'IT Personeli', email: 'it@test.com', role: Role.IT_STAFF, department: 'Bilgi İşlem' },
  { name: 'Denetçi', email: 'auditor@test.com', role: Role.AUDITOR, department: 'İç Denetim' },
  { name: 'Standart Çalışan', email: 'user@test.com', role: Role.EMPLOYEE, department: 'Satış' },
];

async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Seed üretim ortamında çalıştırılamaz.');

  const password = await bcrypt.hash(DEV_PASSWORD, 12);
  for (const u of users) {
    await prisma.user.upsert({ where: { email: u.email }, update: {}, create: { ...u, password } });
  }

  for (const name of [
    'Dizüstü Bilgisayar',
    'Masaüstü Bilgisayar',
    'Monitör',
    'Telefon',
    'Çevre Birimi',
  ]) {
    const exists = await prisma.category.findFirst({
      where: { name, parentId: null, deletedAt: null },
    });
    if (!exists) await prisma.category.create({ data: { name } });
  }
  for (const name of ['Merkez Ofis', 'Depo', 'Şube - Ankara']) {
    const exists = await prisma.location.findFirst({ where: { name, deletedAt: null } });
    if (!exists) await prisma.location.create({ data: { name } });
  }

  console.log(
    'Seed tamamlandı. Kullanıcılar:',
    users.map((u) => `${u.email} (${u.role})`).join(', ')
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
