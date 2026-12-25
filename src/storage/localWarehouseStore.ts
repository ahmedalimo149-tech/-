import {
  SECTION_LABELS,
  type ClientId,
  type MovementRecord,
  type MovementType,
  type ProductRecipe,
  type SectionKey,
  type StickerMode,
  type UndoSnapshot,
  type Unit3,
  type VoucherLine,
  type VoucherType,
  type WarehouseDatabase,
  type WarehouseItem,
  type WarehouseVoucher,
} from '../types/warehouse';
import { fmt, getTodayIsoDate } from '../utils/warehouseMath';

export const STORAGE_KEY = 'factory_warehouse_offline_v1';
const MAX_UNDO_HISTORY = 15;

const SHINTECH_PRODUCTS = [
  'مفتاح عادي',
  'مفتاح بيانو',
  'بريزة عادية',
  'بريزة بيانو',
  'مفتاح تكييف بيانو',
  'مفتاح سخان بيانو',
  'USP',
  'جرس بلبل',
  'مفتاح ديفاتير',
  'بريزة يونيفرسال',
  'بريزة مجوفة',
  'مفتاح طوري',
];

const ALRAYES_PRODUCTS = ['أب داون', 'اسبوت 6+6'];

const PACKAGING_ITEMS = [
  'علب مفتاح أبيض',
  'علب مفتاح أسود',
  'كرتون مفتاح أسود',
  'كرتون بريزة أبيض',
  'علب بريزة أبيض',
  'كرتون بريزة أسود',
  'علب بريزة أسود',
  'ستيكر (لكل الأصناف)',
];

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function findMatchingItem(
  items: WarehouseItem[],
  sourceItem: WarehouseItem,
  targetSection: SectionKey,
): WarehouseItem | undefined {
  const sourceKey = (sourceItem.groupKey || sourceItem.name).trim();
  return items.find(
    (it) =>
      it.clientId === sourceItem.clientId &&
      it.section === targetSection &&
      ((it.groupKey && it.groupKey === sourceKey) || it.name.trim() === sourceKey),
  );
}

export function buildDefaultRecipeForFinished(
  finishedItem: WarehouseItem,
  allItems: WarehouseItem[],
): ProductRecipe {
  const clientPackaging = allItems.filter(
    (it) => it.clientId === finishedItem.clientId && it.section === 'packaging',
  );
  const semiMatch = findMatchingItem(allItems, finishedItem, 'semi');
  const suppliesMatch = findMatchingItem(allItems, finishedItem, 'supplies');

  const isSocket = finishedItem.name.includes('بريزة');
  const boxName = isSocket ? 'علب بريزة أبيض' : 'علب مفتاح أبيض';
  const cartonName = isSocket ? 'كرتون بريزة أبيض' : 'كرتون مفتاح أسود';

  const boxItem = clientPackaging.find((p) => p.name.includes(boxName)) || clientPackaging[0];
  const cartonItem =
    clientPackaging.find((p) => p.name.includes(cartonName)) ||
    clientPackaging.find((p) => p.name.includes('كرتون'));
  const stickerItem = clientPackaging.find((p) => p.name.includes('ستيكر'));

  return {
    semiItemId: semiMatch?.id,
    suppliesItemId: suppliesMatch?.id,
    deductSupplies: Boolean(suppliesMatch),
    boxPackagingItemId: boxItem?.id,
    cartonPackagingItemId: cartonItem?.id,
    stickerPackagingItemId: stickerItem?.id,
    stickerMode: stickerItem ? 'carton' : 'none',
  };
}

function buildSeedItemsForClient(
  clientId: ClientId,
  productNames: string[],
  today: string,
): WarehouseItem[] {
  const items: WarehouseItem[] = [];
  const sectionsForProducts: Array<Exclude<SectionKey, 'packaging'>> = [
    'semi',
    'supplies',
    'finished',
  ];

  for (const sec of sectionsForProducts) {
    productNames.forEach((name, idx) => {
      items.push({
        id: `${clientId}_${sec}_${idx + 1}`,
        clientId,
        section: sec,
        groupKey: name,
        name,
        perBox: 30,
        perCarton: 360,
        inPieces: 0,
        outPieces: 0,
        balancePieces: 0,
        minAlert: sec === 'finished' ? 0 : 100,
        lastDate: today,
        sortOrder: idx + 1,
      });
    });
  }

  PACKAGING_ITEMS.forEach((name, idx) => {
    items.push({
      id: `${clientId}_packaging_${idx + 1}`,
      clientId,
      section: 'packaging',
      name,
      perBox: 1,
      perCarton: name.includes('كرتون') ? 1 : 12,
      inPieces: 0,
      outPieces: 0,
      balancePieces: 0,
      minAlert: 50,
      lastDate: today,
      sortOrder: idx + 1,
    });
  });

  // Attach smart BOM packaging recipes for finished items
  return items.map((it) =>
    it.section === 'finished' ? { ...it, recipe: buildDefaultRecipeForFinished(it, items) } : it,
  );
}

export function createDefaultDatabase(): WarehouseDatabase {
  const today = getTodayIsoDate(0);
  return {
    version: 2,
    activeClientId: 'shintech',
    items: [
      ...buildSeedItemsForClient('shintech', SHINTECH_PRODUCTS, today),
      ...buildSeedItemsForClient('alrayes', ALRAYES_PRODUCTS, today),
    ],
    movements: [],
    vouchers: [],
    undoHistory: [],
  };
}

export function loadDatabase(): WarehouseDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createDefaultDatabase();
      saveDatabase(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<WarehouseDatabase>;
    if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.movements)) {
      const seeded = createDefaultDatabase();
      saveDatabase(seeded);
      return seeded;
    }
    const items = parsed.items.map((it) =>
      it.section === 'finished' && !it.recipe
        ? { ...it, recipe: buildDefaultRecipeForFinished(it, parsed.items!) }
        : it,
    );
    return {
      version: 2,
      activeClientId: parsed.activeClientId === 'alrayes' ? 'alrayes' : 'shintech',
      items,
      movements: parsed.movements,
      vouchers: Array.isArray(parsed.vouchers) ? parsed.vouchers : [],
      undoHistory: Array.isArray(parsed.undoHistory) ? parsed.undoHistory : [],
    };
  } catch {
    return createDefaultDatabase();
  }
}

export function saveDatabase(db: WarehouseDatabase): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors silently
  }
}

function pushUndoSnapshot(db: WarehouseDatabase, label: string): UndoSnapshot[] {
  const snap: UndoSnapshot = {
    id: makeId('undo'),
    label,
    items: db.items,
    movements: db.movements,
    vouchers: db.vouchers,
    createdAtIso: new Date().toISOString(),
  };
  return [snap, ...db.undoHistory].slice(0, MAX_UNDO_HISTORY);
}

export function undoLastAction(db: WarehouseDatabase): {
  nextDb: WarehouseDatabase;
  restoredLabel: string | null;
} {
  if (!db.undoHistory || db.undoHistory.length === 0) {
    return { nextDb: db, restoredLabel: null };
  }
  const [latest, ...rest] = db.undoHistory;
  const nextDb: WarehouseDatabase = {
    ...db,
    items: latest.items,
    movements: latest.movements,
    vouchers: latest.vouchers || [],
    undoHistory: rest,
  };
  saveDatabase(nextDb);
  return { nextDb, restoredLabel: latest.label };
}

export function addWarehouseItem(
  db: WarehouseDatabase,
  params: {
    clientId: ClientId;
    section: SectionKey;
    name: string;
    perBox: number;
    perCarton: number;
    minAlert: number;
    initialPieces: number;
    workDate: string;
  },
): WarehouseDatabase {
  const cleanName = params.name.trim();
  if (!cleanName) return db;

  const sameSection = db.items.filter(
    (it) => it.clientId === params.clientId && it.section === params.section,
  );
  const maxOrder = sameSection.reduce((m, it) => Math.max(m, it.sortOrder), 0);
  const initPieces = Math.max(0, round2(params.initialPieces || 0));
  const baseItem: WarehouseItem = {
    id: makeId('item'),
    clientId: params.clientId,
    section: params.section,
    groupKey: params.section !== 'packaging' ? cleanName : undefined,
    name: cleanName,
    perBox: Math.max(1, params.perBox || 1),
    perCarton: Math.max(1, params.perCarton || 1),
    inPieces: initPieces,
    outPieces: 0,
    balancePieces: initPieces,
    minAlert: Math.max(0, params.minAlert || 0),
    lastDate: params.workDate || getTodayIsoDate(0),
    sortOrder: maxOrder + 1,
  };

  const newItem =
    baseItem.section === 'finished'
      ? { ...baseItem, recipe: buildDefaultRecipeForFinished(baseItem, db.items) }
      : baseItem;

  const nextMovements = [...db.movements];
  if (initPieces > 0) {
    nextMovements.unshift({
      id: makeId('mov'),
      clientId: params.clientId,
      section: params.section,
      itemId: newItem.id,
      itemName: newItem.name,
      type: 'receive',
      qtyInput: initPieces,
      unit: 'قطعة',
      piecesCount: initPieces,
      signedPieces: initPieces,
      workDate: params.workDate || getTodayIsoDate(0),
      note: 'رصيد افتتاحي عند إضافة الصنف',
      createdAtIso: new Date().toISOString(),
    });
  }

  const nextDb: WarehouseDatabase = {
    ...db,
    items: [...db.items, newItem],
    movements: nextMovements,
    undoHistory: pushUndoSnapshot(db, `إضافة صنف (${newItem.name})`),
  };
  saveDatabase(nextDb);
  return nextDb;
}

export function updateWarehouseItemMeta(
  db: WarehouseDatabase,
  itemId: string,
  updates: {
    name: string;
    perBox: number;
    perCarton: number;
    minAlert: number;
    recipe?: ProductRecipe;
  },
): WarehouseDatabase {
  const cleanName = updates.name.trim();
  if (!cleanName) return db;

  const nextDb: WarehouseDatabase = {
    ...db,
    items: db.items.map((it) =>
      it.id === itemId
        ? {
            ...it,
            name: cleanName,
            perBox: Math.max(1, updates.perBox || 1),
            perCarton: Math.max(1, updates.perCarton || 1),
            minAlert: Math.max(0, updates.minAlert || 0),
            recipe: updates.recipe !== undefined ? updates.recipe : it.recipe,
          }
        : it,
    ),
    undoHistory: pushUndoSnapshot(db, `تعديل بيانات (${cleanName})`),
  };
  saveDatabase(nextDb);
  return nextDb;
}

export function deleteWarehouseItem(db: WarehouseDatabase, itemId: string): WarehouseDatabase {
  const target = db.items.find((it) => it.id === itemId);
  const nextDb: WarehouseDatabase = {
    ...db,
    items: db.items.filter((it) => it.id !== itemId),
    undoHistory: pushUndoSnapshot(db, `حذف صنف (${target?.name || ''})`),
  };
  saveDatabase(nextDb);
  return nextDb;
}

export function resetWarehouseItemBalance(
  db: WarehouseDatabase,
  itemId: string,
  workDate: string,
): WarehouseDatabase {
  const target = db.items.find((it) => it.id === itemId);
  if (!target) return db;

  const prevBalance = target.balancePieces;
  const mov: MovementRecord = {
    id: makeId('mov'),
    clientId: target.clientId,
    section: target.section,
    itemId: target.id,
    itemName: target.name,
    type: 'reset',
    qtyInput: Math.abs(prevBalance),
    unit: 'قطعة',
    piecesCount: Math.abs(prevBalance),
    signedPieces: -prevBalance,
    workDate: workDate || getTodayIsoDate(0),
    note: `تصفير الرصيد (كان ${fmt(prevBalance)} قطعة)`,
    createdAtIso: new Date().toISOString(),
  };

  const nextDb: WarehouseDatabase = {
    ...db,
    items: db.items.map((it) =>
      it.id === itemId
        ? {
            ...it,
            inPieces: 0,
            outPieces: 0,
            balancePieces: 0,
            lastDate: workDate || getTodayIsoDate(0),
          }
        : it,
    ),
    movements: [mov, ...db.movements],
    undoHistory: pushUndoSnapshot(db, `تصفير (${target.name})`),
  };
  saveDatabase(nextDb);
  return nextDb;
}

export interface RecordMovementParams {
  itemId: string;
  type: Exclude<MovementType, 'reset' | 'audit'>;
  qtyInput: number;
  unit: Unit3;
  piecesCount: number;
  workDate: string;
  note: string;
  autoDeductSemiOnProduction?: boolean;
  semiSourceItemId?: string;
  alsoDeductSuppliesOnProduction?: boolean;
  suppliesSourceItemId?: string;
  deductBoxPackagingOnProduction?: boolean;
  boxPackagingItemId?: string;
  deductCartonPackagingOnProduction?: boolean;
  cartonPackagingItemId?: string;
  deductStickerOnProduction?: boolean;
  stickerPackagingItemId?: string;
  stickerMode?: StickerMode;
}

function applySingleMovementToState(
  items: WarehouseItem[],
  params: RecordMovementParams,
): { nextItems: WarehouseItem[]; newMovements: MovementRecord[]; mainMovement: MovementRecord } {
  const target = items.find((it) => it.id === params.itemId);
  if (!target) {
    throw new Error('الصنف غير موجود.');
  }
  const pieces = round2(params.piecesCount);
  if (pieces <= 0) {
    throw new Error('الكمية يجب أن تكون أكبر من صفر.');
  }

  const safeDate = params.workDate || getTodayIsoDate(0);
  const nowIso = new Date().toISOString();
  const recipe = target.recipe || {};

  // Accumulate piece deductions by itemId to safely handle edge cases where multiple rules point to one item
  const extraDeductions: Array<{
    item: WarehouseItem;
    deductAmount: number;
    unitLabel: Unit3;
    note: string;
  }> = [];

  if (params.type === 'production') {
    const useSemi = params.autoDeductSemiOnProduction !== false;
    if (useSemi) {
      const semiId = params.semiSourceItemId || recipe.semiItemId;
      const semiItem = semiId
        ? items.find((it) => it.id === semiId)
        : findMatchingItem(items, target, 'semi');
      if (semiItem) {
        extraDeductions.push({
          item: semiItem,
          deductAmount: pieces,
          unitLabel: params.unit,
          note: `خصم تلقائي نصف مصنع لإنتاج (${target.name})`,
        });
      }
    }

    const useSupplies =
      params.alsoDeductSuppliesOnProduction !== undefined
        ? params.alsoDeductSuppliesOnProduction
        : Boolean(recipe.deductSupplies);
    if (useSupplies) {
      const supId = params.suppliesSourceItemId || recipe.suppliesItemId;
      const supItem = supId
        ? items.find((it) => it.id === supId)
        : findMatchingItem(items, target, 'supplies');
      if (supItem) {
        extraDeductions.push({
          item: supItem,
          deductAmount: pieces,
          unitLabel: params.unit,
          note: `خصم تلقائي مستلزمات لإنتاج (${target.name})`,
        });
      }
    }

    const useBox =
      params.deductBoxPackagingOnProduction !== undefined
        ? params.deductBoxPackagingOnProduction
        : Boolean(recipe.boxPackagingItemId);
    const boxId = params.boxPackagingItemId || recipe.boxPackagingItemId;
    if (useBox && boxId) {
      const boxItem = items.find((it) => it.id === boxId);
      const boxesNeeded = round2(pieces / Math.max(1, target.perBox || 1));
      if (boxItem && boxesNeeded > 0) {
        extraDeductions.push({
          item: boxItem,
          deductAmount: boxesNeeded,
          unitLabel: 'قطعة',
          note: `خصم علب تلقائي لإنتاج (${target.name} — ${fmt(pieces)} ق)`,
        });
      }
    }

    const useCarton =
      params.deductCartonPackagingOnProduction !== undefined
        ? params.deductCartonPackagingOnProduction
        : Boolean(recipe.cartonPackagingItemId);
    const cartonId = params.cartonPackagingItemId || recipe.cartonPackagingItemId;
    if (useCarton && cartonId) {
      const cartonItem = items.find((it) => it.id === cartonId);
      const cartonsNeeded = round2(pieces / Math.max(1, target.perCarton || 1));
      if (cartonItem && cartonsNeeded > 0) {
        extraDeductions.push({
          item: cartonItem,
          deductAmount: cartonsNeeded,
          unitLabel: 'قطعة',
          note: `خصم كراتين تلقائي لإنتاج (${target.name} — ${fmt(pieces)} ق)`,
        });
      }
    }

    const sMode = params.stickerMode || recipe.stickerMode || 'none';
    const useSticker =
      params.deductStickerOnProduction !== undefined
        ? params.deductStickerOnProduction && sMode !== 'none'
        : Boolean(recipe.stickerPackagingItemId) && sMode !== 'none';
    const stickerId = params.stickerPackagingItemId || recipe.stickerPackagingItemId;
    if (useSticker && stickerId) {
      const stickerItem = items.find((it) => it.id === stickerId);
      const stickerNeeded =
        sMode === 'carton'
          ? round2(pieces / Math.max(1, target.perCarton || 1))
          : sMode === 'box'
            ? round2(pieces / Math.max(1, target.perBox || 1))
            : pieces;
      if (stickerItem && stickerNeeded > 0) {
        extraDeductions.push({
          item: stickerItem,
          deductAmount: stickerNeeded,
          unitLabel: 'قطعة',
          note: `خصم ستيكر تلقائي لإنتاج (${target.name})`,
        });
      }
    }
  }

  const deductionByItemId = new Map<string, number>();
  for (const d of extraDeductions) {
    deductionByItemId.set(
      d.item.id,
      round2((deductionByItemId.get(d.item.id) || 0) + d.deductAmount),
    );
  }

  const isInbound = params.type === 'receive' || params.type === 'production';

  const nextItems = items.map((it) => {
    let nextIn = it.inPieces;
    let nextOut = it.outPieces;
    let touched = false;

    if (it.id === target.id) {
      if (isInbound) nextIn = round2(nextIn + pieces);
      else nextOut = round2(nextOut + pieces);
      touched = true;
    }

    const extraOut = deductionByItemId.get(it.id);
    if (extraOut && extraOut > 0) {
      nextOut = round2(nextOut + extraOut);
      touched = true;
    }

    if (!touched) return it;
    return {
      ...it,
      inPieces: nextIn,
      outPieces: nextOut,
      balancePieces: round2(nextIn - nextOut),
      lastDate: safeDate,
    };
  });

  const mainMovement: MovementRecord = {
    id: makeId('mov'),
    clientId: target.clientId,
    section: target.section,
    itemId: target.id,
    itemName: target.name,
    type: params.type,
    qtyInput: params.qtyInput,
    unit: params.unit,
    piecesCount: pieces,
    signedPieces: isInbound ? pieces : -pieces,
    workDate: safeDate,
    note: params.note.trim(),
    createdAtIso: nowIso,
    autoDeductedName:
      extraDeductions.length > 0 ? extraDeductions.map((d) => d.item.name).join(' + ') : undefined,
  };

  const deductionMovements: MovementRecord[] = extraDeductions.map((d) => ({
    id: makeId('mov'),
    clientId: d.item.clientId,
    section: d.item.section,
    itemId: d.item.id,
    itemName: d.item.name,
    type: 'issue',
    qtyInput: d.deductAmount,
    unit: d.unitLabel,
    piecesCount: d.deductAmount,
    signedPieces: -d.deductAmount,
    workDate: safeDate,
    note: d.note,
    createdAtIso: nowIso,
  }));

  return {
    nextItems,
    newMovements: [mainMovement, ...deductionMovements],
    mainMovement,
  };
}

export function recordWarehouseMovement(
  db: WarehouseDatabase,
  params: RecordMovementParams,
): { nextDb: WarehouseDatabase; movement: MovementRecord } {
  const target = db.items.find((it) => it.id === params.itemId);
  const { nextItems, newMovements, mainMovement } = applySingleMovementToState(db.items, params);

  const labelAction =
    params.type === 'production'
      ? 'إنتاج'
      : params.type === 'loading'
        ? 'تحميل'
        : params.type === 'receive'
          ? 'استلام'
          : 'صرف';

  const nextDb: WarehouseDatabase = {
    ...db,
    items: nextItems,
    movements: [...newMovements, ...db.movements],
    undoHistory: pushUndoSnapshot(
      db,
      `${labelAction} (${target?.name || ''} — ${fmt(params.piecesCount)} ق)`,
    ),
  };
  saveDatabase(nextDb);
  return { nextDb, movement: mainMovement };
}

export function recordBatchMovements(
  db: WarehouseDatabase,
  entries: RecordMovementParams[],
  batchLabel = 'ورقة الوردية',
): { nextDb: WarehouseDatabase; count: number; totalPieces: number } {
  const validEntries = entries.filter((e) => e.piecesCount > 0 && e.qtyInput > 0);
  if (validEntries.length === 0) {
    throw new Error('لم يتم إدخال أي كمية صالحة.');
  }

  let workingItems = db.items;
  const collectedMovements: MovementRecord[] = [];
  let totalPieces = 0;

  for (const entry of validEntries) {
    const res = applySingleMovementToState(workingItems, entry);
    workingItems = res.nextItems;
    collectedMovements.push(...res.newMovements);
    totalPieces = round2(totalPieces + entry.piecesCount);
  }

  const nextDb: WarehouseDatabase = {
    ...db,
    items: workingItems,
    movements: [...collectedMovements, ...db.movements],
    undoHistory: pushUndoSnapshot(db, `${batchLabel} (${fmt(validEntries.length)} أصناف)`),
  };
  saveDatabase(nextDb);
  return { nextDb, count: validEntries.length, totalPieces };
}

export function createWarehouseVoucher(
  db: WarehouseDatabase,
  params: {
    clientId: ClientId;
    type: VoucherType;
    workDate: string;
    driverOrSupplier: string;
    vehicleNumber: string;
    note: string;
    lines: VoucherLine[];
  },
): { nextDb: WarehouseDatabase; voucher: WarehouseVoucher } {
  const validLines = params.lines.filter((l) => l.piecesCount > 0 && l.qtyInput > 0);
  if (validLines.length === 0) {
    throw new Error('أضف صنفاً واحداً على الأقل بكمية أكبر من صفر.');
  }

  const voucherNumber = `${params.type === 'loading' ? 'LD' : 'RC'}-${String(
    db.vouchers.length + 1,
  ).padStart(4, '0')}`;
  const safeDate = params.workDate || getTodayIsoDate(0);
  const nowIso = new Date().toISOString();

  const headerParts = [
    `إذن رقم ${voucherNumber}`,
    params.driverOrSupplier ? `${params.type === 'loading' ? 'سائق/عميل' : 'مورد'}: ${params.driverOrSupplier}` : '',
    params.vehicleNumber ? `سيارة: ${params.vehicleNumber}` : '',
    params.note.trim(),
  ].filter(Boolean);
  const combinedNote = headerParts.join(' • ');

  let workingItems = db.items;
  const collectedMovements: MovementRecord[] = [];
  let totalPieces = 0;

  for (const line of validLines) {
    const res = applySingleMovementToState(workingItems, {
      itemId: line.itemId,
      type: params.type,
      qtyInput: line.qtyInput,
      unit: line.unit,
      piecesCount: line.piecesCount,
      workDate: safeDate,
      note: combinedNote,
    });
    workingItems = res.nextItems;
    collectedMovements.push(...res.newMovements);
    totalPieces = round2(totalPieces + line.piecesCount);
  }

  const voucher: WarehouseVoucher = {
    id: makeId('vch'),
    number: voucherNumber,
    clientId: params.clientId,
    type: params.type,
    workDate: safeDate,
    driverOrSupplier: params.driverOrSupplier.trim(),
    vehicleNumber: params.vehicleNumber.trim(),
    note: params.note.trim(),
    lines: validLines,
    totalPieces,
    createdAtIso: nowIso,
  };

  const nextDb: WarehouseDatabase = {
    ...db,
    items: workingItems,
    movements: [...collectedMovements, ...db.movements],
    vouchers: [voucher, ...db.vouchers],
    undoHistory: pushUndoSnapshot(
      db,
      `${params.type === 'loading' ? 'إذن تحميل' : 'إذن استلام'} ${voucherNumber}`,
    ),
  };
  saveDatabase(nextDb);
  return { nextDb, voucher };
}

export function bulkUpdateItemsSettings(
  db: WarehouseDatabase,
  updates: Array<{ itemId: string; perBox: number; perCarton: number; minAlert: number }>,
): WarehouseDatabase {
  const map = new Map(updates.map((u) => [u.itemId, u]));
  const nextDb: WarehouseDatabase = {
    ...db,
    items: db.items.map((it) => {
      const u = map.get(it.id);
      if (!u) return it;
      return {
        ...it,
        perBox: Math.max(1, u.perBox || 1),
        perCarton: Math.max(1, u.perCarton || 1),
        minAlert: Math.max(0, u.minAlert || 0),
      };
    }),
    undoHistory: pushUndoSnapshot(db, `تعديل إعدادات (${fmt(updates.length)} أصناف)`),
  };
  saveDatabase(nextDb);
  return nextDb;
}

export function applyPhysicalStocktake(
  db: WarehouseDatabase,
  adjustments: Array<{ itemId: string; actualPieces: number; workDate: string; note?: string }>,
): { nextDb: WarehouseDatabase; adjustedCount: number } {
  const adjMap = new Map(adjustments.map((a) => [a.itemId, a]));
  const nowIso = new Date().toISOString();
  const auditMovements: MovementRecord[] = [];

  const nextItems = db.items.map((it) => {
    const adj = adjMap.get(it.id);
    if (!adj) return it;
    const diff = round2(adj.actualPieces - it.balancePieces);
    if (Math.abs(diff) < 0.001) return it;

    const safeDate = adj.workDate || getTodayIsoDate(0);
    const nextIn = diff > 0 ? round2(it.inPieces + diff) : it.inPieces;
    const nextOut = diff < 0 ? round2(it.outPieces + Math.abs(diff)) : it.outPieces;

    auditMovements.push({
      id: makeId('mov'),
      clientId: it.clientId,
      section: it.section,
      itemId: it.id,
      itemName: it.name,
      type: 'audit',
      qtyInput: Math.abs(diff),
      unit: 'قطعة',
      piecesCount: Math.abs(diff),
      signedPieces: diff,
      workDate: safeDate,
      note:
        adj.note?.trim() ||
        `جرد فعلي: كان ${fmt(it.balancePieces)} وأصبح ${fmt(adj.actualPieces)} قطعة`,
      createdAtIso: nowIso,
    });

    return {
      ...it,
      inPieces: nextIn,
      outPieces: nextOut,
      balancePieces: round2(nextIn - nextOut),
      lastDate: safeDate,
    };
  });

  if (auditMovements.length === 0) {
    return { nextDb: db, adjustedCount: 0 };
  }

  const nextDb: WarehouseDatabase = {
    ...db,
    items: nextItems,
    movements: [...auditMovements, ...db.movements],
    undoHistory: pushUndoSnapshot(db, `تسوية جرد (${fmt(auditMovements.length)} أصناف)`),
  };
  saveDatabase(nextDb);
  return { nextDb, adjustedCount: auditMovements.length };
}
