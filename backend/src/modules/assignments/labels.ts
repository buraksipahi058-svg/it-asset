import { AssetStatus, ItemType } from '@prisma/client';

export const statusLabel: Record<AssetStatus, string> = {
  IN_STORAGE: 'Depoda',
  IN_USE: 'Kullanımda',
  UNDER_MAINTENANCE: 'Bakımda',
  FAULTY: 'Arızalı',
  LOST: 'Kayıp',
  RETIRED: 'Hurdaya ayrıldı',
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
