// Arayüzdeki tüm sabit metinler ve enum karşılıkları tek yerde.
import type { AssetStatus, AuditAction, ItemType, Role } from '../api/types';

export const statusLabel: Record<AssetStatus, string> = {
  IN_STORAGE: 'Depoda',
  IN_USE: 'Kullanımda',
  UNDER_MAINTENANCE: 'Bakımda',
  FAULTY: 'Arızalı',
  LOST: 'Kayıp',
  RETIRED: 'Hurdaya ayrıldı',
};

export const statusColor: Record<AssetStatus, string> = {
  IN_STORAGE: 'blue',
  IN_USE: 'green',
  UNDER_MAINTENANCE: 'yellow',
  FAULTY: 'red',
  LOST: 'grape',
  RETIRED: 'gray',
};

export const roleLabel: Record<Role, string> = {
  ADMIN: 'Yönetici',
  IT_STAFF: 'IT Personeli',
  AUDITOR: 'Denetçi',
  EMPLOYEE: 'Çalışan',
};

export const itemTypeLabel: Record<ItemType, string> = {
  NOTEBOOK: 'Dizüstü Bilgisayar',
  PHONE: 'Telefon',
  SIM_CARD: 'SIM Kart',
  MONITOR: 'Monitör',
  ACCESSORY: 'Aksesuar',
  BAG: 'Çanta',
  KEYBOARD_MOUSE: 'Klavye / Mouse',
  OTHER: 'Diğer',
};

export const auditActionLabel: Record<AuditAction, string> = {
  CREATE: 'Oluşturma',
  UPDATE: 'Güncelleme',
  DELETE: 'Silme',
  RESTORE: 'Geri alma',
  ASSIGN: 'Zimmet',
  RETURN: 'İade',
  LOGIN: 'Giriş',
  ACCEPT: 'Zimmet kabulü',
  IMPORT: 'İçe aktarma',
  MAINTENANCE: 'Bakım',
};

export const entityLabel: Record<string, string> = {
  Asset: 'Cihaz',
  User: 'Kullanıcı',
  Category: 'Kategori',
  Location: 'Lokasyon',
  UserAssignmentDocument: 'Zimmet belgesi',
  Maintenance: 'Bakım kaydı',
};

export const toOptions = <K extends string>(map: Record<K, string>) =>
  (Object.entries(map) as [K, string][]).map(([value, label]) => ({ value, label }));

export const t = {
  appName: 'IT Demirbaş',
  save: 'Kaydet',
  cancel: 'Vazgeç',
  delete: 'Sil',
  edit: 'Düzenle',
  create: 'Oluştur',
  search: 'Ara',
  confirmTitle: 'Emin misiniz?',
  saved: 'Kaydedildi',
  noData: 'Kayıt bulunamadı',
  loading: 'Yükleniyor...',
};

export const maintenanceTypeLabel: Record<string, string> = {
  REPAIR: 'Arıza onarımı',
  MAINTENANCE: 'Periyodik bakım',
  INSPECTION: 'Kontrol / test',
  UPGRADE: 'Yükseltme',
};
export const maintenanceStatusLabel: Record<string, string> = {
  OPEN: 'Açık',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal',
};
export const maintenanceStatusColor: Record<string, string> = {
  OPEN: 'yellow',
  COMPLETED: 'green',
  CANCELLED: 'gray',
};
