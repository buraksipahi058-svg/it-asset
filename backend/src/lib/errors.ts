export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (msg: string, details?: unknown) => new AppError(400, msg, details);
export const unauthorized = (msg = 'Oturum açmanız gerekiyor.') => new AppError(401, msg);
export const forbidden = (msg = 'Bu işlem için yetkiniz yok.') => new AppError(403, msg);
export const notFound = (msg = 'Kayıt bulunamadı.') => new AppError(404, msg);
export const conflict = (msg: string, details?: unknown) => new AppError(409, msg, details);
