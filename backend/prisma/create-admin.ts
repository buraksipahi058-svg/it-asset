import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../src/lib/prisma';

/**
 * Üretimde ilk yönetici hesabını oluşturur (seed üretimde çalışmaz).
 * Kullanım (şifre komut satırına yazılmaz, ortam değişkeninden okunur):
 *   ADMIN_EMAIL=... ADMIN_NAME=... ADMIN_PASSWORD=... node dist/prisma/create-admin.js
 * Sistemde zaten aktif bir ADMIN varsa hiçbir şey yapmaz.
 */
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.ADMIN_NAME?.trim() || 'Sistem Yöneticisi';
  const password = process.env.ADMIN_PASSWORD ?? '';

  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    throw new Error('ADMIN_EMAIL geçerli bir e-posta olmalıdır.');
  if (password.length < 12) throw new Error('ADMIN_PASSWORD en az 12 karakter olmalıdır.');

  const existingAdmin = await prisma.user.findFirst({
    where: { role: Role.ADMIN, deletedAt: null },
    select: { email: true },
  });
  if (existingAdmin) {
    console.info(`Zaten bir yönetici var (${existingAdmin.email}); işlem yapılmadı.`);
    return;
  }
  if (await prisma.user.findUnique({ where: { email } }))
    throw new Error(`${email} adresiyle bir kullanıcı zaten var.`);

  await prisma.user.create({
    data: { email, name, role: Role.ADMIN, password: await bcrypt.hash(password, 12) },
  });
  console.info(`Yönetici oluşturuldu: ${email}`);
}

main()
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
