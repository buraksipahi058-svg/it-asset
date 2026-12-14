import type { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      /** authenticate middleware'i tarafından doldurulur */
      user?: { id: number; role: Role; name: string; email: string };
    }
  }
}

export {};
