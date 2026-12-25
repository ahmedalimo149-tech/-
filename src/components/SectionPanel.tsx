import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  LayoutGrid,
  Plus,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLIENT_INFO,
  MOVEMENT_LABELS,
  SECTION_LABELS,
  type ClientId,
  type MovementType,
  type ProductRecipe,
  type SectionKey,
  type StickerMode,
  type Unit3,
  type WarehouseItem,
} from '../types/warehouse';
import {
  UNITS_3,
  fmt,
  fromPieces,
  getTodayIsoDate,
  parseNum,
  toPieces,
} from '../utils/warehouseMath';
import {
  DispatchTruckIcon,
  FinishedWarehouseIcon,
  InboundIcon,
  OutboundIcon,
  PackagingRawIcon,
  SectionIconBox,
  SemiFinishedIcon,
  SuppliesIcon,
} from './AppIcons';
import {
  findMatchingItem,
  type RecordMovementParams,
} from '../storage/localWarehouseStore';

interface SectionPanelProps {
  clientId: ClientId;
  section: SectionKey;
  allItems: WarehouseItem[];
  onRecordMovement: (params: RecordMovementParams) => void;
  onAddItem: (params: {
    clientId: ClientId;
    section: SectionKey;
    name: string;
    perBox: number;
    perCarton: number;
    minAlert: number;
    initialPieces: number;
    workDate: string;
  }) => void;
  onUpdateItemMeta: (
    itemId: string,
    updates: {
      name: string;
      perBox: number;
      perCarton: number;
      minAlert: number;
      recipe?: ProductRecipe;
    },
  ) => void;
  onResetItem: (itemId: string, workDate: string) => void;
  onDeleteItem: (itemId: string) => void;
}

function getSectionMeta(section: SectionKey) {
  switch (section) {
    case 'semi':
      return {
        title: SECTION_LABELS.semi,
        subtitle: 'تسجيل الاستلام (الوارد) والصرف — يتم الخصم تلقائياً عند تسجيل إنتاج الصالة',
        icon: <SemiFinishedIcon className="w-5 h-5" />,
      };
    case 'supplies':
      return {
        title: SECTION_LABELS.supplies,
        subtitle: 'خامات ومستلزمات التشغيل لكل صنف بالقطع والعلب والكراتين',
        icon: <SuppliesIcon className="w-5 h-5" />,
      };
    case 'packaging':
      return {
        title: SECTION_LABELS.packaging,
        subtitle: 'متابعة الوارد والصادر والمتبقي تلقائياً لعلب وكراتين التعبئة والاستيكر',
        icon: <PackagingRawIcon className="w-5 h-5" />,
      };
    case 'finished':
      return {
        title: SECTION_LABELS.finished,
        subtitle: 'إنتاج الصالة (يخصم أوتوماتيك من نصف المصنع والمستلزمات والتعبئة) + التحميل للعميل',
        icon: <FinishedWarehouseIcon className="w-5 h-5" />,
      };
  }
}

export const SectionPanel: React.FC<SectionPanelProps> = ({
  clientId,
  section,
  allItems,
  onRecordMovement,
  onAddItem,
  onUpdateItemMeta,
  onResetItem,
  onDeleteItem,
}) => {
  const sectionMeta = getSectionMeta(section);
  const clientName = CLIENT_INFO[clientId].name;

  const [search, setSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Add item form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPerBox, setNewPerBox] = useState('30');
  const [newPerCarton, setNewPerCarton] = useState('360');
  const [newMinAlert, setNewMinAlert] = useState(section === 'finished' ? '0' : '100');
  const [newInitialQty, setNewInitialQty] = useState('0');
  const [newInitialUnit, setNewInitialUnit] = useState<Unit3>('قطعة');
  const [newWorkDate, setNewWorkDate] = useState(getTodayIsoDate(0));

  // Edit item & BOM recipe state
  const [editingItem, setEditingItem] = useState<WarehouseItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editPerBox, setEditPerBox] = useState('30');
  const [editPerCarton, setEditPerCarton] = useState('360');
  const [editMinAlert, setEditMinAlert] = useState('0');
  const [editSemiId, setEditSemiId] = useState('');
  const [editSuppliesId, setEditSuppliesId] = useState('');
  const [editDeductSupplies, setEditDeductSupplies] = useState(true);
  const [editBoxId, setEditBoxId] = useState('');
  const [editCartonId, setEditCartonId] = useState('');
  const [editStickerId, setEditStickerId] = useState('');
  const [editStickerMode, setEditStickerMode] = useState<StickerMode>('carton');

  // Two-step confirmation IDs
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Transaction modal state
  const [txModal, setTxModal] = useState<{
    item: WarehouseItem;
    type: Exclude<MovementType, 'reset' | 'audit'>;
  } | null>(null);
  const [txDate, setTxDate] = useState(getTodayIsoDate(0));
  const [txQty, setTxQty] = useState('');
  const [txUnit, setTxUnit] = useState<Unit3>('قطعة');
  const [txNote, setTxNote] = useState('');
  const [txError, setTxError] = useState('');

  // Production BOM toggles in modal
  const [txAutoDeductSemi, setTxAutoDeductSemi] = useState(true);
  const [txSemiId, setTxSemiId] = useState('');
  const [txAlsoSupplies, setTxAlsoSupplies] = useState(true);
  const [txSuppliesId, setTxSuppliesId] = useState('');
  const [txDeductBox, setTxDeductBox] = useState(true);
  const [txBoxId, setTxBoxId] = useState('');
  const [txDeductCarton, setTxDeductCarton] = useState(true);
  const [txCartonId, setTxCartonId] = useState('');
  const [txDeductSticker, setTxDeductSticker] = useState(true);
  const [txStickerId, setTxStickerId] = useState('');
  const [txStickerMode, setTxStickerMode] = useState<StickerMode>('carton');

  const sectionItems = useMemo(() => {
    return allItems
      .filter((it) => it.clientId === clientId && it.section === section)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [allItems, clientId, section]);

  const clientSemiItems = useMemo(
    () =>
      allItems
        .filter((it) => it.clientId === clientId && it.section === 'semi')
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allItems, clientId],
  );

  const clientSuppliesItems = useMemo(
    () =>
      allItems
        .filter((it) => it.clientId === clientId && it.section === 'supplies')
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allItems, clientId],
  );

  const clientPackagingItems = useMemo(
    () =>
      allItems
        .filter((it) => it.clientId === clientId && it.section === 'packaging')
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allItems, clientId],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sectionItems.filter((it) => {
      if (q && !it.name.toLowerCase().includes(q)) return false;
      if (onlyLowStock) {
        const isLow = it.balancePieces < 0 || (it.minAlert > 0 && it.balancePieces <= it.minAlert);
        if (!isLow) return false;
      }
      return true;
    });
  }, [sectionItems, search, onlyLowStock]);

  const sectionTotals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let totalBalance = 0;
    let lowCount = 0;
    for (const it of sectionItems) {
      totalIn += it.inPieces;
      totalOut += it.outPieces;
      totalBalance += it.balancePieces;
      if (it.balancePieces < 0 || (it.minAlert > 0 && it.balancePieces <= it.minAlert)) {
        lowCount += 1;
      }
    }
    return { totalIn, totalOut, totalBalance, lowCount };
  }, [sectionItems]);

  const openTxModal = (item: WarehouseItem, type: Exclude<MovementType, 'reset' | 'audit'>) => {
    const recipe = item.recipe || {};
    const matchedSemi = findMatchingItem(allItems, item, 'semi');
    const matchedSup = findMatchingItem(allItems, item, 'supplies');

    setTxModal({ item, type });
    setTxDate(getTodayIsoDate(0));
    setTxQty('');
    setTxUnit(type === 'production' || type === 'loading' ? 'كرتونة' : 'قطعة');
    setTxNote('');
    setTxError('');

    setTxAutoDeductSemi(true);
    setTxSemiId(recipe.semiItemId || matchedSemi?.id || clientSemiItems[0]?.id || '');

    setTxAlsoSupplies(recipe.deductSupplies !== false && Boolean(recipe.suppliesItemId || matchedSup));
    setTxSuppliesId(recipe.suppliesItemId || matchedSup?.id || clientSuppliesItems[0]?.id || '');

    setTxDeductBox(Boolean(recipe.boxPackagingItemId));
    setTxBoxId(recipe.boxPackagingItemId || '');

    setTxDeductCarton(Boolean(recipe.cartonPackagingItemId));
    setTxCartonId(recipe.cartonPackagingItemId || '');

    const sMode = recipe.stickerMode || 'carton';
    setTxStickerMode(sMode);
    setTxDeductSticker(Boolean(recipe.stickerPackagingItemId) && sMode !== 'none');
    setTxStickerId(recipe.stickerPackagingItemId || '');
  };

  const openEditModal = (item: WarehouseItem) => {
    const recipe = item.recipe || {};
    setEditingItem(item);
    setEditName(item.name);
    setEditPerBox(String(item.perBox));
    setEditPerCarton(String(item.perCarton));
    setEditMinAlert(String(item.minAlert));
    setEditSemiId(recipe.semiItemId || '');
    setEditSuppliesId(recipe.suppliesItemId || '');
    setEditDeductSupplies(Boolean(recipe.deductSupplies));
    setEditBoxId(recipe.boxPackagingItemId || '');
    setEditCartonId(recipe.cartonPackagingItemId || '');
    setEditStickerId(recipe.stickerPackagingItemId || '');
    setEditStickerMode(recipe.stickerMode || 'carton');
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const perBox = Math.max(1, Math.round(parseNum(newPerBox) || 1));
    const perCarton = Math.max(1, Math.round(parseNum(newPerCarton) || 1));
    const minAlert = Math.max(0, Math.round(parseNum(newMinAlert) || 0));
    const initialPieces = toPieces(newInitialQty, newInitialUnit, perBox, perCarton);

    onAddItem({
      clientId,
      section,
      name: newName.trim(),
      perBox,
      perCarton,
      minAlert,
      initialPieces,
      workDate: newWorkDate || getTodayIsoDate(0),
    });

    setNewName('');
    setNewInitialQty('0');
    setShowAddForm(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editName.trim()) return;
    const updatedRecipe: ProductRecipe | undefined =
      editingItem.section === 'finished'
        ? {
            semiItemId: editSemiId || undefined,
            suppliesItemId: editSuppliesId || undefined,
            deductSupplies: editDeductSupplies,
            boxPackagingItemId: editBoxId || undefined,
            cartonPackagingItemId: editCartonId || undefined,
            stickerPackagingItemId: editStickerId || undefined,
            stickerMode: editStickerMode,
          }
        : undefined;

    onUpdateItemMeta(editingItem.id, {
      name: editName.trim(),
      perBox: Math.max(1, Math.round(parseNum(editPerBox) || 1)),
      perCarton: Math.max(1, Math.round(parseNum(editPerCarton) || 1)),
      minAlert: Math.max(0, Math.round(parseNum(editMinAlert) || 0)),
      recipe: updatedRecipe,
    });
    setEditingItem(null);
  };

  const txParsedPieces = useMemo(() => {
    if (!txModal) return 0;
    return toPieces(txQty, txUnit, txModal.item.perBox, txModal.item.perCarton);
  }, [txModal, txQty, txUnit]);

  const txBoxesCount = useMemo(() => {
    if (!txModal) return 0;
    return Math.round((txParsedPieces / Math.max(1, txModal.item.perBox || 1)) * 100) / 100;
  }, [txModal, txParsedPieces]);

  const txCartonsCount = useMemo(() => {
    if (!txModal) return 0;
    return Math.round((txParsedPieces / Math.max(1, txModal.item.perCarton || 1)) * 100) / 100;
  }, [txModal, txParsedPieces]);

  const txStickerCount = useMemo(() => {
    if (txStickerMode === 'carton') return txCartonsCount;
    if (txStickerMode === 'box') return txBoxesCount;
    if (txStickerMode === 'piece') return txParsedPieces;
    return 0;
  }, [txStickerMode, txCartonsCount, txBoxesCount, txParsedPieces]);

  const selectedSemiObj = useMemo(
    () => clientSemiItems.find((s) => s.id === txSemiId),
    [clientSemiItems, txSemiId],
  );
  const selectedSuppliesObj = useMemo(
    () => clientSuppliesItems.find((s) => s.id === txSuppliesId),
    [clientSuppliesItems, txSuppliesId],
  );
  const selectedBoxObj = useMemo(
    () => clientPackagingItems.find((p) => p.id === txBoxId),
    [clientPackagingItems, txBoxId],
  );
  const selectedCartonObj = useMemo(
    () => clientPackagingItems.find((p) => p.id === txCartonId),
    [clientPackagingItems, txCartonId],
  );
  const selectedStickerObj = useMemo(
    () => clientPackagingItems.find((p) => p.id === txStickerId),
    [clientPackagingItems, txStickerId],
  );

  const handleSubmitTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txModal) return;
    const qtyNum = parseNum(txQty);
    if (qtyNum <= 0 || txParsedPieces <= 0) {
      setTxError('اكتب كمية صحيحة أكبر من صفر.');
      return;
    }

    try {
      onRecordMovement({
        itemId: txModal.item.id,
        type: txModal.type,
        qtyInput: qtyNum,
        unit: txUnit,
        piecesCount: txParsedPieces,
        workDate: txDate || getTodayIsoDate(0),
        note: txNote,
        autoDeductSemiOnProduction: txModal.type === 'production' ? txAutoDeductSemi : false,
        semiSourceItemId: txModal.type === 'production' && txAutoDeductSemi ? txSemiId : undefined,
        alsoDeductSuppliesOnProduction:
          txModal.type === 'production' ? txAlsoSupplies : false,
        suppliesSourceItemId:
          txModal.type === 'production' && txAlsoSupplies ? txSuppliesId : undefined,
        deductBoxPackagingOnProduction:
          txModal.type === 'production' ? txDeductBox : false,
        boxPackagingItemId: txModal.type === 'production' && txDeductBox ? txBoxId : undefined,
        deductCartonPackagingOnProduction:
          txModal.type === 'production' ? txDeductCarton : false,
        cartonPackagingItemId:
          txModal.type === 'production' && txDeductCarton ? txCartonId : undefined,
        deductStickerOnProduction:
          txModal.type === 'production' ? txDeductSticker : false,
        stickerPackagingItemId:
          txModal.type === 'production' && txDeductSticker ? txStickerId : undefined,
        stickerMode: txModal.type === 'production' ? txStickerMode : 'none',
      });
      setTxModal(null);
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'تعذر تسجيل الحركة.');
    }
  };

  const primaryActionType: Exclude<MovementType, 'reset' | 'audit'> =
    section === 'finished' ? 'production' : 'receive';
  const secondaryActionType: Exclude<MovementType, 'reset' | 'audit'> =
    section === 'finished' ? 'loading' : 'issue';

  const primaryButtonLabel =
    section === 'finished'
      ? 'إنتاج الصالة (+)'
      : section === 'packaging'
        ? 'وارد (+)'
        : 'استلام / وارد (+)';

  const secondaryButtonLabel =
    section === 'finished'
      ? 'تحميل للعميل (-)'
      : section === 'packaging'
        ? 'صادر (-)'
        : 'صرف (-)';

  return (
    <div className="space-y-4">
      {/* Section Header & Summary */}
      <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <SectionIconBox tone={section === 'finished' ? 'primary' : 'neutral'} size="md">
              {sectionMeta.icon}
            </SectionIconBox>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5c6f65]">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#111c17]">
                  {sectionMeta.title}
                </h2>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-[#0f5132]">عميل: {clientName}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#5c6f65] mt-1">{sectionMeta.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setNewWorkDate(getTodayIsoDate(0));
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0f5132] hover:bg-[#0c4228] text-white text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            إضافة صنف جديد
          </button>
        </div>

        {/* Section KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-4 border-t border-[#eef2ef]">
          <div className="bg-[#f8faf9] border border-[#e4ebe7] rounded-xl p-3">
            <div className="text-xs text-[#5c6f65]">عدد الأصناف</div>
            <div className="text-xl font-extrabold font-mono-num text-[#111c17] mt-0.5">
              {fmt(sectionItems.length)}
            </div>
          </div>
          <div className="bg-[#f8faf9] border border-[#e4ebe7] rounded-xl p-3">
            <div className="text-xs text-[#5c6f65]">إجمالي الوارد</div>
            <div className="text-xl font-extrabold font-mono-num text-[#0f5132] mt-0.5">
              {fmt(sectionTotals.totalIn)}
            </div>
          </div>
          <div className="bg-[#f8faf9] border border-[#e4ebe7] rounded-xl p-3">
            <div className="text-xs text-[#5c6f65]">إجمالي الصادر</div>
            <div className="text-xl font-extrabold font-mono-num text-neutral-800 mt-0.5">
              {fmt(sectionTotals.totalOut)}
            </div>
          </div>
          <div
            className={`border rounded-xl p-3 ${
              sectionTotals.lowCount > 0
                ? 'bg-amber-50 border-amber-200'
                : 'bg-[#f1f8f4] border-[#cce3d6]'
            }`}
          >
            <div className="text-xs text-[#5c6f65]">الرصيد المتبقي (قطعة)</div>
            <div className="text-xl font-extrabold font-mono-num text-[#111c17] mt-0.5">
              {fmt(sectionTotals.totalBalance)}
            </div>
          </div>
        </div>
      </section>

      {/* Inline Add Item Drawer */}
      {showAddForm && (
        <form
          onSubmit={handleCreateItem}
          className="bg-white border-2 border-[#0f5132] rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#111c17]">
              إضافة صنف جديد في ({sectionMeta.title} — {clientName})
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-2 text-[#5c6f65] hover:text-[#111c17] rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#354c41] mb-1">اسم الصنف *</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="مثال: جسم مفتاح أو كرتون أبيض"
                className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm focus:outline-none focus:border-[#0f5132]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#354c41] mb-1">
                عدد القطع في العلبة
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={newPerBox}
                onChange={(e) => setNewPerBox(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num focus:outline-none focus:border-[#0f5132]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#354c41] mb-1">
                عدد القطع في الكرتونة
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={newPerCarton}
                onChange={(e) => setNewPerCarton(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num focus:outline-none focus:border-[#0f5132]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#354c41] mb-1">
                حد التنبيه بالنواقص (قطعة)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={newMinAlert}
                onChange={(e) => setNewMinAlert(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num focus:outline-none focus:border-[#0f5132]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#354c41] mb-1">
                الرصيد الافتتاحي (اختياري)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={newInitialQty}
                  onChange={(e) => setNewInitialQty(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num focus:outline-none focus:border-[#0f5132]"
                />
                <select
                  value={newInitialUnit}
                  onChange={(e) => setNewInitialUnit(e.target.value as Unit3)}
                  className="min-h-[44px] px-2.5 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-xs font-bold"
                >
                  {UNITS_3.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#354c41] mb-1">التاريخ</label>
              <input
                type="date"
                value={newWorkDate}
                onChange={(e) => setNewWorkDate(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num focus:outline-none focus:border-[#0f5132]"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#d6e0db] text-sm font-bold text-[#354c41]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0f5132] hover:bg-[#0c4228] text-white text-sm font-bold"
            >
              حفظ الصنف
            </button>
          </div>
        </form>
      )}

      {/* Search & Controls Bar */}
      <div className="bg-white border border-[#e2e8e5] rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5c6f65] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`ابحث في أصناف ${sectionMeta.title}...`}
            className="w-full min-h-[44px] pr-10 pl-3 bg-[#f8faf9] border border-[#e2e8e5] rounded-xl text-sm focus:outline-none focus:border-[#0f5132]"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyLowStock((v) => !v)}
            className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              onlyLowStock
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-[#f8faf9] text-[#354c41] border-[#e2e8e5] hover:bg-amber-50'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            النواقص ({fmt(sectionTotals.lowCount)})
          </button>

          <div className="flex items-center bg-[#f4f6f5] border border-[#e2e8e5] rounded-xl p-1">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="عرض كروت"
              className={`min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-bold ${
                viewMode === 'cards' ? 'bg-white text-[#0f5132] shadow-xs' : 'text-[#5c6f65]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">كروت</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="عرض جدول"
              className={`min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-bold ${
                viewMode === 'table' ? 'bg-white text-[#0f5132] shadow-xs' : 'text-[#5c6f65]'
              }`}
            >
              <Table2 className="w-4 h-4" />
              <span className="hidden sm:inline">جدول</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty Filter Result */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-[#e2e8e5] rounded-2xl p-8 text-center">
          <p className="text-sm font-bold text-[#354c41]">لا توجد أصناف مطابقة للبحث حالياً</p>
          <p className="text-xs text-[#5c6f65] mt-1">
            جرب مسح البحث أو إيقاف فلتر النواقص أو أضف صنفاً جديداً
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredItems.map((it) => {
            const isLow =
              it.balancePieces < 0 || (it.minAlert > 0 && it.balancePieces <= it.minAlert);
            const boxes = fromPieces(it.balancePieces, 'علبة', it.perBox, it.perCarton);
            const cartons = fromPieces(it.balancePieces, 'كرتونة', it.perBox, it.perCarton);
            const isResetConfirming = confirmResetId === it.id;
            const isDeleteConfirming = confirmDeleteId === it.id;

            return (
              <article
                key={it.id}
                className={`bg-white rounded-2xl border p-4 flex flex-col justify-between transition-colors ${
                  it.balancePieces < 0
                    ? 'border-red-300 bg-red-50/20'
                    : isLow
                      ? 'border-amber-300 bg-amber-50/20'
                      : 'border-[#e2e8e5]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-extrabold text-[#111c17] leading-snug">
                        {it.name}
                      </h3>
                      <div className="text-[11px] text-[#5c6f65] mt-0.5 font-mono-num">
                        العلبة: {fmt(it.perBox)} ق · الكرتونة: {fmt(it.perCarton)} ق · {it.lastDate}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(it)}
                        title="تعديل الصنف وربط التعبئة"
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#5c6f65] hover:text-[#0f5132] hover:bg-[#edf6f1]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setConfirmResetId(isResetConfirming ? null : it.id);
                        }}
                        title="تصفير رصيد الصنف"
                        className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg transition-colors ${
                          isResetConfirming
                            ? 'bg-amber-100 text-amber-800'
                            : 'text-[#5c6f65] hover:text-amber-700 hover:bg-amber-50'
                        }`}
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmResetId(null);
                          setConfirmDeleteId(isDeleteConfirming ? null : it.id);
                        }}
                        title="حذف الصنف"
                        className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg transition-colors ${
                          isDeleteConfirming
                            ? 'bg-red-100 text-red-700'
                            : 'text-[#5c6f65] hover:text-red-700 hover:bg-red-50'
                        }`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isResetConfirming && (
                    <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-900">تصفير رصيد هذا الصنف؟</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onResetItem(it.id, getTodayIsoDate(0));
                            setConfirmResetId(null);
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-amber-600 text-white font-bold"
                        >
                          نعم، صفّر
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetId(null)}
                          className="min-h-[36px] px-3 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}

                  {isDeleteConfirming && (
                    <div className="mt-2.5 p-2.5 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-red-900">حذف الصنف نهائياً؟</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteItem(it.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-red-600 text-white font-bold"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-3 rounded-lg bg-white border border-red-300 text-red-900 font-bold"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Big Clear Balance Block */}
                  <div className="mt-3 p-3 rounded-xl bg-[#f7faf8] border border-[#e3ebe6]">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#5c6f65]">الرصيد الحالي</span>
                      {isLow && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          حد التنبيه: {fmt(it.minAlert)}
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-3xl font-extrabold font-mono-num mt-1 ${
                        it.balancePieces < 0
                          ? 'text-red-700'
                          : isLow
                            ? 'text-amber-700'
                            : 'text-[#111c17]'
                      }`}
                    >
                      {fmt(it.balancePieces)}{' '}
                      <span className="text-xs font-semibold text-[#5c6f65]">قطعة</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-2.5 pt-2 border-t border-[#e3ebe6] text-xs font-mono-num text-[#354c41]">
                      <div>
                        بالعلبة: <strong>{fmt(boxes)}</strong>
                      </div>
                      <div>
                        بالكرتونة: <strong>{fmt(cartons)}</strong>
                      </div>
                      <div className="text-[#0f5132]">
                        وارد: <strong>{fmt(it.inPieces)}</strong>
                      </div>
                      <div className="text-neutral-700">
                        صادر: <strong>{fmt(it.outPieces)}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Big Mobile Action Buttons */}
                <div className="grid grid-cols-2 gap-2 mt-3.5">
                  <button
                    type="button"
                    onClick={() => openTxModal(it, primaryActionType)}
                    className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#0f5132] hover:bg-[#0c4228] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <InboundIcon className="w-4 h-4 shrink-0" />
                    <span>{primaryButtonLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openTxModal(it, secondaryActionType)}
                    className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#f4f6f5] hover:bg-[#e5ece8] border border-[#cfd9d4] text-[#111c17] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    {section === 'finished' ? (
                      <DispatchTruckIcon className="w-4 h-4 shrink-0 text-[#0f5132]" />
                    ) : (
                      <OutboundIcon className="w-4 h-4 shrink-0 text-red-700" />
                    )}
                    <span>{secondaryButtonLabel}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#e2e8e5] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#f8faf9] border-b border-[#e2e8e5] text-xs text-[#5c6f65]">
                  <th className="py-3 px-3 font-semibold">الصنف</th>
                  <th className="py-3 px-3 font-semibold">علبة / كرتونة</th>
                  <th className="py-3 px-3 font-semibold">وارد</th>
                  <th className="py-3 px-3 font-semibold">صادر</th>
                  <th className="py-3 px-3 font-semibold">الرصيد (قطعة)</th>
                  <th className="py-3 px-3 font-semibold">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef] text-sm">
                {filteredItems.map((it) => {
                  const isLow =
                    it.balancePieces < 0 || (it.minAlert > 0 && it.balancePieces <= it.minAlert);

                  return (
                    <tr key={it.id} className={isLow ? 'bg-amber-50/40' : 'hover:bg-[#f8faf9]'}>
                      <td className="py-3 px-3 font-bold text-[#111c17]">
                        <div>{it.name}</div>
                        <div className="text-[11px] font-normal text-[#5c6f65] font-mono-num">
                          آخر حركة: {it.lastDate}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono-num text-[#5c6f65]">
                        {fmt(it.perBox)} / {fmt(it.perCarton)}
                      </td>
                      <td className="py-3 px-3 font-mono-num font-semibold text-[#0f5132]">
                        {fmt(it.inPieces)}
                      </td>
                      <td className="py-3 px-3 font-mono-num text-neutral-700">
                        {fmt(it.outPieces)}
                      </td>
                      <td
                        className={`py-3 px-3 font-mono-num text-base font-extrabold ${
                          it.balancePieces < 0
                            ? 'text-red-700'
                            : isLow
                              ? 'text-amber-700'
                              : 'text-[#111c17]'
                        }`}
                      >
                        {fmt(it.balancePieces)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openTxModal(it, primaryActionType)}
                            className="min-h-[40px] px-3 rounded-lg bg-[#0f5132] text-white text-xs font-bold whitespace-nowrap"
                          >
                            {primaryButtonLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => openTxModal(it, secondaryActionType)}
                            className="min-h-[40px] px-3 rounded-lg bg-[#f4f6f5] border border-[#cfd9d4] text-[#111c17] text-xs font-bold whitespace-nowrap"
                          >
                            {secondaryButtonLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(it)}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#5c6f65] hover:bg-[#edf6f1]"
                            title="تعديل"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transaction Modal */}
      {txModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setTxModal(null)}
        >
          <div
            className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#e2e8e5] p-5 space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#0f5132]">
                  {MOVEMENT_LABELS[txModal.type]} · {clientName}
                </div>
                <h3 className="text-lg font-extrabold text-[#111c17] mt-0.5">
                  {txModal.item.name}
                </h3>
                <p className="text-xs text-[#5c6f65] font-mono-num">
                  الرصيد الحالي: {fmt(txModal.item.balancePieces)} قطعة (العلبة{' '}
                  {fmt(txModal.item.perBox)} ق · الكرتونة {fmt(txModal.item.perCarton)} ق)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTxModal(null)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#5c6f65] hover:text-[#111c17] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitTx} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#354c41] mb-1">التاريخ</label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full min-h-[46px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num focus:outline-none focus:border-[#0f5132]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#354c41] mb-1">الكمية *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    value={txQty}
                    onChange={(e) => {
                      setTxQty(e.target.value);
                      setTxError('');
                    }}
                    placeholder="اكتب العدد..."
                    className="w-full min-h-[46px] px-3 bg-[#f8faf9] border-2 border-[#0f5132]/40 rounded-xl text-base font-extrabold font-mono-num focus:outline-none focus:border-[#0f5132]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#354c41] mb-1.5">
                  وحدة الإدخال (يحول تلقائياً للقطعة)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {UNITS_3.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setTxUnit(u)}
                      className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors ${
                        txUnit === u
                          ? 'bg-[#0f5132] text-white border-[#0f5132]'
                          : 'bg-[#f8faf9] text-[#354c41] border-[#d6e0db]'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Calculation Preview */}
              <div className="bg-[#f4f7f5] border border-[#dce6e0] rounded-xl p-3.5 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#5c6f65]">الإجمالي المحسوب:</span>
                  <span className="text-lg font-extrabold font-mono-num text-[#0f5132]">
                    {fmt(txParsedPieces)} قطعة
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#5c6f65] font-mono-num">
                  <span>يعادل: {fmt(txBoxesCount)} علبة</span>
                  <span>{fmt(txCartonsCount)} كرتونة</span>
                </div>
                <div className="pt-2 border-t border-[#dce6e0] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#354c41]">
                    الرصيد الجديد في ({SECTION_LABELS[txModal.item.section]}):
                  </span>
                  <span className="text-sm font-extrabold font-mono-num text-[#111c17]">
                    {fmt(
                      txModal.type === 'receive' || txModal.type === 'production'
                        ? txModal.item.balancePieces + txParsedPieces
                        : txModal.item.balancePieces - txParsedPieces,
                    )}{' '}
                    قطعة
                  </span>
                </div>
              </div>

              {/* Production Auto-Deduction BOM Breakdown */}
              {txModal.type === 'production' && (
                <div className="bg-[#edf6f1] border border-[#c6dfd1] rounded-xl p-3.5 space-y-3">
                  <div className="text-xs font-extrabold text-[#0f5132]">
                    الخصم التلقائي المصاحب للإنتاج (شجرة الصنف)
                  </div>

                  {/* Semi-finished */}
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#111c17]">
                      <input
                        type="checkbox"
                        checked={txAutoDeductSemi}
                        onChange={(e) => setTxAutoDeductSemi(e.target.checked)}
                        className="w-4 h-4 accent-[#0f5132]"
                      />
                      خصم من نصف مصنع (-{fmt(txParsedPieces)} قطعة)
                    </label>
                    {txAutoDeductSemi && clientSemiItems.length > 0 && (
                      <div className="pr-6 space-y-1">
                        <select
                          value={txSemiId}
                          onChange={(e) => setTxSemiId(e.target.value)}
                          className="w-full min-h-[40px] px-2.5 bg-white border border-[#c6dfd1] rounded-lg text-xs font-bold"
                        >
                          {clientSemiItems.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} (متوفر: {fmt(s.balancePieces)} ق)
                            </option>
                          ))}
                        </select>
                        {selectedSemiObj && (
                          <div className="text-[11px] font-mono-num text-[#354c41]">
                            المتبقي بعد الخصم:{' '}
                            <strong>{fmt(selectedSemiObj.balancePieces - txParsedPieces)} ق</strong>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Supplies */}
                  {clientSuppliesItems.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-[#c6dfd1]/70">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#111c17]">
                        <input
                          type="checkbox"
                          checked={txAlsoSupplies}
                          onChange={(e) => setTxAlsoSupplies(e.target.checked)}
                          className="w-4 h-4 accent-[#0f5132]"
                        />
                        خصم من المستلزمات (-{fmt(txParsedPieces)} قطعة)
                      </label>
                      {txAlsoSupplies && (
                        <div className="pr-6 space-y-1">
                          <select
                            value={txSuppliesId}
                            onChange={(e) => setTxSuppliesId(e.target.value)}
                            className="w-full min-h-[40px] px-2.5 bg-white border border-[#c6dfd1] rounded-lg text-xs font-bold"
                          >
                            {clientSuppliesItems.map((sup) => (
                              <option key={sup.id} value={sup.id}>
                                {sup.name} (متوفر: {fmt(sup.balancePieces)} ق)
                              </option>
                            ))}
                          </select>
                          {selectedSuppliesObj && (
                            <div className="text-[11px] font-mono-num text-[#354c41]">
                              المتبقي بعد الخصم:{' '}
                              <strong>
                                {fmt(selectedSuppliesObj.balancePieces - txParsedPieces)} ق
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Boxes Packaging */}
                  {clientPackagingItems.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-[#c6dfd1]/70">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#111c17]">
                        <input
                          type="checkbox"
                          checked={txDeductBox}
                          onChange={(e) => setTxDeductBox(e.target.checked)}
                          className="w-4 h-4 accent-[#0f5132]"
                        />
                        خصم علب التعبئة (-{fmt(txBoxesCount)} علبة)
                      </label>
                      {txDeductBox && (
                        <div className="pr-6 space-y-1">
                          <select
                            value={txBoxId}
                            onChange={(e) => setTxBoxId(e.target.value)}
                            className="w-full min-h-[40px] px-2.5 bg-white border border-[#c6dfd1] rounded-lg text-xs font-bold"
                          >
                            <option value="">— اختر صنف العلب —</option>
                            {clientPackagingItems.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} (متوفر: {fmt(p.balancePieces)})
                              </option>
                            ))}
                          </select>
                          {selectedBoxObj && (
                            <div className="text-[11px] font-mono-num text-[#354c41]">
                              المتبقي بعد الخصم:{' '}
                              <strong>{fmt(selectedBoxObj.balancePieces - txBoxesCount)}</strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Cartons Packaging */}
                  {clientPackagingItems.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-[#c6dfd1]/70">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#111c17]">
                        <input
                          type="checkbox"
                          checked={txDeductCarton}
                          onChange={(e) => setTxDeductCarton(e.target.checked)}
                          className="w-4 h-4 accent-[#0f5132]"
                        />
                        خصم كراتين التعبئة (-{fmt(txCartonsCount)} كرتونة)
                      </label>
                      {txDeductCarton && (
                        <div className="pr-6 space-y-1">
                          <select
                            value={txCartonId}
                            onChange={(e) => setTxCartonId(e.target.value)}
                            className="w-full min-h-[40px] px-2.5 bg-white border border-[#c6dfd1] rounded-lg text-xs font-bold"
                          >
                            <option value="">— اختر صنف الكرتون —</option>
                            {clientPackagingItems.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} (متوفر: {fmt(p.balancePieces)})
                              </option>
                            ))}
                          </select>
                          {selectedCartonObj && (
                            <div className="text-[11px] font-mono-num text-[#354c41]">
                              المتبقي بعد الخصم:{' '}
                              <strong>
                                {fmt(selectedCartonObj.balancePieces - txCartonsCount)}
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Sticker Packaging */}
                  {clientPackagingItems.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-[#c6dfd1]/70">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#111c17]">
                        <input
                          type="checkbox"
                          checked={txDeductSticker}
                          onChange={(e) => setTxDeductSticker(e.target.checked)}
                          className="w-4 h-4 accent-[#0f5132]"
                        />
                        خصم الاستيكر (-{fmt(txStickerCount)})
                      </label>
                      {txDeductSticker && (
                        <div className="pr-6 grid grid-cols-2 gap-2">
                          <select
                            value={txStickerId}
                            onChange={(e) => setTxStickerId(e.target.value)}
                            className="min-h-[40px] px-2.5 bg-white border border-[#c6dfd1] rounded-lg text-xs font-bold"
                          >
                            <option value="">— اختر الاستيكر —</option>
                            {clientPackagingItems.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({fmt(p.balancePieces)})
                              </option>
                            ))}
                          </select>
                          <select
                            value={txStickerMode}
                            onChange={(e) => setTxStickerMode(e.target.value as StickerMode)}
                            className="min-h-[40px] px-2 bg-white border border-[#c6dfd1] rounded-lg text-xs font-bold"
                          >
                            <option value="carton">لكل كرتونة</option>
                            <option value="box">لكل علبة</option>
                            <option value="piece">لكل قطعة</option>
                          </select>
                          {selectedStickerObj && (
                            <div className="col-span-2 text-[11px] font-mono-num text-[#354c41]">
                              المتبقي بعد الخصم:{' '}
                              <strong>
                                {fmt(selectedStickerObj.balancePieces - txStickerCount)}
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#354c41] mb-1">
                  ملاحظة (اختياري)
                </label>
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="مثال: وردية صباحية / سيارة نقل / رقم بوليصة"
                  className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm focus:outline-none focus:border-[#0f5132]"
                />
              </div>

              {txError && (
                <div className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {txError}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0f5132] hover:bg-[#0c4228] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  تأكيد وحفظ الحركة
                </button>
                <button
                  type="button"
                  onClick={() => setTxModal(null)}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#d6e0db] text-sm font-bold text-[#354c41]"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Item + Recipe Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#e2e8e5] p-5 space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#111c17]">
                تعديل الصنف {editingItem.section === 'finished' ? 'وربط خامات التعبئة' : ''}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#5c6f65] hover:text-[#111c17]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#354c41] mb-1">اسم الصنف</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm focus:outline-none focus:border-[#0f5132]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-[#354c41] mb-1">
                    قطع/علبة
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editPerBox}
                    onChange={(e) => setEditPerBox(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#354c41] mb-1">
                    قطع/كرتونة
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editPerCarton}
                    onChange={(e) => setEditPerCarton(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#354c41] mb-1">
                    حد التنبيه
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editMinAlert}
                    onChange={(e) => setEditMinAlert(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num"
                  />
                </div>
              </div>

              {editingItem.section === 'finished' && (
                <div className="bg-[#f4f7f5] border border-[#dce6e0] rounded-xl p-3.5 space-y-2.5">
                  <div className="text-xs font-extrabold text-[#0f5132]">
                    ربط شجرة الصنف عند إنتاج الصالة
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#354c41] mb-1">
                      نصف المصنع المسحوب
                    </label>
                    <select
                      value={editSemiId}
                      onChange={(e) => setEditSemiId(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                    >
                      <option value="">— بدون —</option>
                      {clientSemiItems.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-[#354c41]">
                        المستلزمات المسحوبة
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0f5132]">
                        <input
                          type="checkbox"
                          checked={editDeductSupplies}
                          onChange={(e) => setEditDeductSupplies(e.target.checked)}
                          className="accent-[#0f5132]"
                        />
                        تفعيل الخصم التلقائي
                      </label>
                    </div>
                    <select
                      value={editSuppliesId}
                      onChange={(e) => setEditSuppliesId(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                    >
                      <option value="">— بدون —</option>
                      {clientSuppliesItems.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-[#354c41] mb-1">
                        صنف العلب
                      </label>
                      <select
                        value={editBoxId}
                        onChange={(e) => setEditBoxId(e.target.value)}
                        className="w-full min-h-[40px] px-2 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                      >
                        <option value="">— بدون —</option>
                        {clientPackagingItems.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#354c41] mb-1">
                        صنف الكرتون
                      </label>
                      <select
                        value={editCartonId}
                        onChange={(e) => setEditCartonId(e.target.value)}
                        className="w-full min-h-[40px] px-2 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                      >
                        <option value="">— بدون —</option>
                        {clientPackagingItems.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-[#354c41] mb-1">
                        صنف الاستيكر
                      </label>
                      <select
                        value={editStickerId}
                        onChange={(e) => setEditStickerId(e.target.value)}
                        className="w-full min-h-[40px] px-2 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                      >
                        <option value="">— بدون —</option>
                        {clientPackagingItems.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#354c41] mb-1">
                        معدل خصم الاستيكر
                      </label>
                      <select
                        value={editStickerMode}
                        onChange={(e) => setEditStickerMode(e.target.value as StickerMode)}
                        className="w-full min-h-[40px] px-2 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                      >
                        <option value="carton">1 لكل كرتونة</option>
                        <option value="box">1 لكل علبة</option>
                        <option value="piece">1 لكل قطعة</option>
                        <option value="none">بدون خصم استيكر</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#0f5132] hover:bg-[#0c4228] text-white text-sm font-bold"
                >
                  حفظ التعديلات
                </button>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="min-h-[46px] px-4 rounded-xl border border-[#d6e0db] text-sm font-bold text-[#354c41]"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
