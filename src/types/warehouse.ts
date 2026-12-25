export type ClientId = 'shintech' | 'alrayes';

export type SectionKey = 'semi' | 'supplies' | 'packaging' | 'finished';

export type Unit3 = 'قطعة' | 'علبة' | 'كرتونة';

export type MovementType = 'receive' | 'production' | 'loading' | 'issue' | 'reset' | 'audit';

export type StickerMode = 'carton' | 'box' | 'piece' | 'none';

export type VoucherType = 'loading' | 'receive';

export type ActiveTab =
  | 'home'
  | 'semi'
  | 'supplies'
  | 'packaging'
  | 'finished'
  | 'operations'
  | 'vouchers'
  | 'inventory'
  | 'movements'
  | 'reports';

export const CLIENT_INFO: Record<ClientId, { id: ClientId; name: string; subtitle: string }> = {
  shintech: {
    id: 'shintech',
    name: 'شن تك',
    subtitle: '12 صنف رئيسي + 8 أصناف تعبئة وتغليف',
  },
  alrayes: {
    id: 'alrayes',
    name: 'الريس',
    subtitle: 'أب داون + اسبوت 6+6 + 8 أصناف تعبئة وتغليف',
  },
};

export const SECTION_LABELS: Record<SectionKey, string> = {
  semi: 'نصف مصنع',
  supplies: 'مستلزمات',
  packaging: 'تعبئة وتغليف',
  finished: 'المنتج التام',
};

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  receive: 'استلام (وارد)',
  production: 'إنتاج الصالة',
  loading: 'تحميل للعميل',
  issue: 'صرف / صادر',
  reset: 'تصفير الرصيد',
  audit: 'تسوية جرد فعلي',
};

export interface ProductRecipe {
  semiItemId?: string;
  suppliesItemId?: string;
  deductSupplies?: boolean;
  boxPackagingItemId?: string;
  cartonPackagingItemId?: string;
  stickerPackagingItemId?: string;
  stickerMode?: StickerMode;
}

export interface WarehouseItem {
  id: string;
  clientId: ClientId;
  section: SectionKey;
  /** Shared key linking the same product across semi, supplies, and finished (e.g. "مفتاح عادي") */
  groupKey?: string;
  name: string;
  perBox: number;
  perCarton: number;
  inPieces: number;
  outPieces: number;
  balancePieces: number;
  minAlert: number;
  lastDate: string;
  sortOrder: number;
  recipe?: ProductRecipe;
}

export interface MovementRecord {
  id: string;
  clientId: ClientId;
  section: SectionKey;
  itemId: string;
  itemName: string;
  type: MovementType;
  qtyInput: number;
  unit: Unit3;
  piecesCount: number;
  signedPieces: number;
  workDate: string;
  note: string;
  createdAtIso: string;
  autoDeductedName?: string;
}

export interface VoucherLine {
  itemId: string;
  itemName: string;
  section: SectionKey;
  qtyInput: number;
  unit: Unit3;
  piecesCount: number;
}

export interface WarehouseVoucher {
  id: string;
  number: string;
  clientId: ClientId;
  type: VoucherType;
  workDate: string;
  driverOrSupplier: string;
  vehicleNumber: string;
  note: string;
  lines: VoucherLine[];
  totalPieces: number;
  createdAtIso: string;
}

export interface UndoSnapshot {
  id: string;
  label: string;
  items: WarehouseItem[];
  movements: MovementRecord[];
  vouchers: WarehouseVoucher[];
  createdAtIso: string;
}

export interface WarehouseDatabase {
  version: number;
  activeClientId: ClientId;
  items: WarehouseItem[];
  movements: MovementRecord[];
  vouchers: WarehouseVoucher[];
  undoHistory: UndoSnapshot[];
}
