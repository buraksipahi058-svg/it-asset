/** Kullanıcı yanıtlarında kullanılacak alanlar — password ASLA burada olmaz. */
export const userPublicSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const userBriefSelect = { id: true, name: true, email: true, department: true } as const;
