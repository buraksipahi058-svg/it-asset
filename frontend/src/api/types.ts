export type Role = 'ADMIN' | 'IT_STAFF' | 'AUDITOR' | 'EMPLOYEE';
export type AssetStatus = 'IN_STORAGE' | 'IN_USE' | 'UNDER_MAINTENANCE' | 'FAULTY' | 'LOST' | 'RETIRED';
export type ItemType =
  'NOTEBOOK' | 'PHONE' | 'SIM_CARD' | 'MONITOR' | 'ACCESSORY' | 'BAG' | 'KEYBOARD_MOUSE' | 'OTHER';
export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'RESTORE'
  | 'ASSIGN'
  | 'RETURN'
  | 'LOGIN'
  | 'ACCEPT'
  | 'IMPORT'
  | 'MAINTENANCE';

export type Paginated<T> = { data: T[]; total: number; page: number; pageSize: number };

export type User = {
  id: number;
  name: string;
  email: string;
  role: Role;
  department: string | null;
  isActive: boolean;
  createdAt: string;
};
export type UserBrief = Pick<User, 'id' | 'name' | 'email' | 'department'>;

export type Category = { id: number; name: string; parentId: number | null; _count?: { assets: number } };
export type Location = { id: number; name: string; _count?: { assets: number } };

export type Asset = {
  id: number;
  assetTag: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string;
  purchaseDate: string | null;
  warrantyEndDate?: string | null;
  status: AssetStatus;
  notes: string | null;
  mainPhoto: string[];
  photoNames: string[];
  conditionVerificationPhoto: string[];
  categoryId: number;
  locationId: number;
  assignedUserId: number | null;
  category: { id: number; name: string };
  location: { id: number; name: string };
  assignedUser: UserBrief | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type Assignment = {
  id: number;
  assetId: number;
  userId: number;
  assignedAt: string;
  returnedAt: string | null;
  acceptedAt?: string | null;
  notes: string | null;
  returnNotes: string | null;
  conditionPhoto: string[];
  user: UserBrief;
  assignedBy: { id: number; name: string } | null;
  returnedBy: { id: number; name: string } | null;
  documentItem: { id: number; assignmentDocumentId: number; document: { documentNo: string } } | null;
};

export type AssetDetail = Asset & { assignments: Assignment[] };

export type AuditLog = {
  id: number;
  entityType: string;
  entityId: number;
  action: AuditAction;
  before: unknown;
  after: unknown;
  ip: string | null;
  createdAt: string;
  actor: { id: number; name: string; email?: string } | null;
};

export type DocumentItem = {
  id: number;
  itemType: ItemType;
  assetId: number | null;
  brandModel: string | null;
  serialNumber: string | null;
  imei: string | null;
  phoneNumber: string | null;
  description: string | null;
  purchaseDate: string | null;
  warrantyStatus: string | null;
  returnedAt: string | null;
  asset: { id: number; assetTag: string; name: string; serialNumber: string; status: AssetStatus } | null;
};

export type AssignmentDocument = {
  id: number;
  documentNo: string;
  userId: number;
  department: string | null;
  deliveryDate: string;
  returnDate: string | null;
  notes: string | null;
  createdAt: string;
  user: UserBrief;
  createdBy?: { id: number; name: string } | null;
  items?: DocumentItem[];
  _count?: { items: number };
};

export type Dashboard = {
  totalAssets: number;
  statusCounts: Record<AssetStatus, number>;
  byCategory: { categoryId: number; name: string; count: number }[];
  openDocuments: number;
  recentActivity: AuditLog[];
  warranty?: { expired: number; expiringSoon: Asset[] };
  openMaintenance?: number;
};

export type MyAssignment = Assignment & { asset: Asset };

export type MaintenanceType = 'REPAIR' | 'MAINTENANCE' | 'INSPECTION' | 'UPGRADE';
export type MaintenanceStatus = 'OPEN' | 'COMPLETED' | 'CANCELLED';
export type MaintenanceRecord = {
  id: number;
  assetId: number;
  type: MaintenanceType;
  status: MaintenanceStatus;
  title: string;
  description: string | null;
  vendor: string | null;
  cost: string | null;
  startedAt: string;
  completedAt: string | null;
  previousStatus: AssetStatus;
  resultStatus: AssetStatus | null;
  resultNotes: string | null;
  asset: Pick<Asset, 'id' | 'assetTag' | 'name' | 'serialNumber' | 'status'>;
  createdBy: { id: number; name: string } | null;
  completedBy: { id: number; name: string } | null;
};

export type ImportResult = {
  totalRows: number;
  validRows: number;
  imported: number;
  dryRun: boolean;
  errors: { row: number; message: string }[];
  newCategories: string[];
  newLocations: string[];
};
