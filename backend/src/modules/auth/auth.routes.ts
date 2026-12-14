import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { AuditAction } from '@prisma/client';
import { env, isTest } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { audit } from '../../lib/audit';
import { unauthorized } from '../../lib/errors';
import { authenticate, signToken } from '../../middleware/auth';
import { doc } from '../../openapi/registry';
import { userPublicSelect } from '../users/user.select';

export const authRouter = Router();

const loginBody = z.object({
  email: z.string().trim().toLowerCase().email('Geçerli bir e-posta girin.'),
  password: z.string().min(1, 'Şifre zorunludur.'),
});

// Kullanıcı yokken de aynı süreyi harcamak için sahte hash (zamanlama saldırısına karşı)
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);
const INVALID = 'E-posta veya şifre hatalı.';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.LOGIN_RATE_LIMIT,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true',
  message: { error: 'Çok fazla giriş denemesi. Lütfen 15 dakika sonra tekrar deneyin.' },
});

doc({
  method: 'post',
  path: '/auth/login',
  tag: 'Kimlik',
  summary: 'Giriş yap, JWT al',
  body: loginBody,
  public: true,
});
authRouter.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = loginBody.parse(req.body);

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null },
  });
  const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  // Kullanıcı yok / şifre yanlış / pasif: hepsi aynı yanıt (kullanıcı numaralandırmaya karşı)
  if (!user || !valid || !user.isActive) throw unauthorized(INVALID);

  await audit(
    prisma,
    { actorId: user.id, ip: req.ip },
    {
      entityType: 'User',
      entityId: user.id,
      action: AuditAction.LOGIN,
    }
  );

  const { password: _pw, deletedAt: _d, ...safe } = user;
  res.json({ token: signToken(user), user: safe });
});

doc({ method: 'get', path: '/auth/me', tag: 'Kimlik', summary: 'Oturumdaki kullanıcı' });
authRouter.get('/me', authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: userPublicSelect,
  });
  res.json(user);
});
