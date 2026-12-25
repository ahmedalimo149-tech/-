import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardList,
  Layers,
} from 'lucide-react';
import {
  CLIENT_INFO,
  SECTION_LABELS,
  type ClientId,
  type MovementType,
  type SectionKey,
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
import { findMatchingItem, type RecordMovementParams } from '../storage/localWarehouseStore';
import { SectionIconBox } from './AppIcons';

interface OperationsPanelProps {
  clientId: ClientId;
  allItems: WarehouseItem[];
  initialSubTab?: 'batch' | 'readiness';
  onSaveBatch: (entries: RecordMovementParams[], label: string) => void;
}

interface BatchRowInput {
  qty: string;
  unit: Unit3;
}

interface ReadinessRow {
  finishedItem: WarehouseItem;
  maxPieces: number;
  maxCartons: number;
  bottleneckLabel: string;
  bottleneckAvailablePieces: number;
  constraints: Array<{ label: string; rawBalance: number; maxPieces: number; unitHint: string }>;
}

export const OperationsPanel: React.FC<OperationsPanelProps> = ({
  clientId,
  allItems,
  initialSubTab = 'batch',
  onSaveBatch,
}) => {
  const clientName = CLIENT_INFO[clientId].name;
  const [subTab, setSubTab] = useState<'batch' | 'readiness'>(initialSubTab);

  // Batch Shift Entry State
  const [batchType, setBatchType] = useState<Exclude<MovementType, 'reset' | 'audit'>>(
    'production',
  );
  const [batchSection, setBatchSection] = useState<SectionKey>('finished');
  const [batchDate, setBatchDate] = useState(getTodayIsoDate(0));
  const [batchNote, setBatchNote] = useState('وردية اليوم');
  const [rowInputs, setRowInputs] = useState<Record<string, BatchRowInput>>({});
  const [batchError, setBatchError] = useState('');

  const effectiveSection: SectionKey =
    batchType === 'production' || batchType === 'loading' ? 'finished' : batchSection;

  const batchItems = useMemo(
    () =>
      allItems
        .filter((it) => it.clientId === clientId && it.section === effectiveSection)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allItems, clientId, effectiveSection],
  );

  const clientById = useMemo(() => new Map(allItems.map((it) => [it.id, it])), [allItems]);

  const batchSummary = useMemo(() => {
    let filledCount = 0;
    let totalPieces = 0;
    const entries: RecordMovementParams[] = [];

    for (const it of batchItems) {
      const inp = rowInputs[it.id];
      if (!inp) continue;
      const qtyNum = parseNum(inp.qty);
      if (qtyNum <= 0) continue;
      const pcs = toPieces(qtyNum, inp.unit, it.perBox, it.perCarton);
      if (pcs <= 0) continue;

      filledCount += 1;
      totalPieces += pcs;
      entries.push({
        itemId: it.id,
        type: batchType,
        qtyInput: qtyNum,
        unit: inp.unit,
        piecesCount: pcs,
        workDate: batchDate || getTodayIsoDate(0),
        note: batchNote.trim() || 'إدخال ورقة الوردية',
        autoDeductSemiOnProduction: batchType === 'production',
      });
    }

    return { filledCount, totalPieces, entries };
  }, [batchItems, rowInputs, batchType, batchDate, batchNote]);

  const handleBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (batchSummary.entries.length === 0) {
      setBatchError('اكتب كمية لصنف واحد على الأقل قبل الحفظ.');
      return;
    }
    try {
      onSaveBatch(batchSummary.entries, `ورقة الوردية (${clientName})`);
      setRowInputs({});
      setBatchError('');
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'تعذر حفظ ورقة الوردية.');
    }
  };

  // Readiness Calculator (الأصناف الجاهزة للتعبئة)
  const readinessRows = useMemo<ReadinessRow[]>(() => {
    const finishedItems = allItems
      .filter((it) => it.clientId === clientId && it.section === 'finished')
      .sort((a, b) => a.sortOrder - b.sortOrder);

    return finishedItems.map((it) => {
      const recipe = it.recipe || {};
      const constraints: Array<{
        label: string;
        rawBalance: number;
        maxPieces: number;
        unitHint: string;
      }> = [];

      const semiItem =
        (recipe.semiItemId ? clientById.get(recipe.semiItemId) : undefined) ||
        findMatchingItem(allItems, it, 'semi');
      if (semiItem) {
        constraints.push({
          label: `نصف مصنع: ${semiItem.name}`,
          rawBalance: semiItem.balancePieces,
          maxPieces: Math.max(0, semiItem.balancePieces),
          unitHint: 'قطعة',
        });
      }

      if (recipe.deductSupplies) {
        const supItem =
          (recipe.suppliesItemId ? clientById.get(recipe.suppliesItemId) : undefined) ||
          findMatchingItem(allItems, it, 'supplies');
        if (supItem) {
          constraints.push({
            label: `مستلزمات: ${supItem.name}`,
            rawBalance: supItem.balancePieces,
            maxPieces: Math.max(0, supItem.balancePieces),
            unitHint: 'قطعة',
          });
        }
      }

      if (recipe.boxPackagingItemId) {
        const boxItem = clientById.get(recipe.boxPackagingItemId);
        if (boxItem) {
          const maxPcs = Math.max(0, boxItem.balancePieces) * Math.max(1, it.perBox || 1);
          constraints.push({
            label: `علب: ${boxItem.name}`,
            rawBalance: boxItem.balancePieces,
            maxPieces: maxPcs,
            unitHint: 'علبة',
          });
        }
      }

      if (recipe.cartonPackagingItemId) {
        const cartonItem = clientById.get(recipe.cartonPackagingItemId);
        if (cartonItem) {
          const maxPcs = Math.max(0, cartonItem.balancePieces) * Math.max(1, it.perCarton || 1);
          constraints.push({
            label: `كرتون: ${cartonItem.name}`,
            rawBalance: cartonItem.balancePieces,
            maxPieces: maxPcs,
            unitHint: 'كرتونة',
          });
        }
      }

      if (recipe.stickerPackagingItemId && recipe.stickerMode && recipe.stickerMode !== 'none') {
        const stItem = clientById.get(recipe.stickerPackagingItemId);
        if (stItem) {
          const mult =
            recipe.stickerMode === 'carton'
              ? Math.max(1, it.perCarton || 1)
              : recipe.stickerMode === 'box'
                ? Math.max(1, it.perBox || 1)
                : 1;
          constraints.push({
            label: `ستيكر: ${stItem.name}`,
            rawBalance: stItem.balancePieces,
            maxPieces: Math.max(0, stItem.balancePieces) * mult,
            unitHint: 'ستيكر',
          });
        }
      }

      if (constraints.length === 0) {
        return {
          finishedItem: it,
          maxPieces: 0,
          maxCartons: 0,
          bottleneckLabel: 'غير مربوط بخامات',
          bottleneckAvailablePieces: 0,
          constraints: [],
        };
      }

      let limiting = constraints[0];
      for (const c of constraints) {
        if (c.maxPieces < limiting.maxPieces) {
          limiting = c;
        }
      }

      const maxPieces = Math.floor(limiting.maxPieces);
      const maxCartons = Math.floor(fromPieces(maxPieces, 'كرتونة', it.perBox, it.perCarton));

      return {
        finishedItem: it,
        maxPieces,
        maxCartons,
        bottleneckLabel: limiting.label,
        bottleneckAvailablePieces: maxPieces,
        constraints,
      };
    });
  }, [allItems, clientId, clientById]);

  const handleQuickProduceFromReadiness = (row: ReadinessRow) => {
    if (row.maxPieces <= 0) return;
    setBatchType('production');
    setSubTab('batch');
    const unit: Unit3 = row.maxCartons >= 1 ? 'كرتونة' : 'قطعة';
    const qty = row.maxCartons >= 1 ? String(row.maxCartons) : String(row.maxPieces);
    setRowInputs((prev) => ({
      ...prev,
      [row.finishedItem.id]: { qty, unit },
    }));
  };

  return (
    <div className="space-y-4">
      {/* Header + Sub-Mode Switcher */}
      <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SectionIconBox tone="primary" size="md">
              <Layers className="w-5 h-5" />
            </SectionIconBox>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111c17]">
                ورقة الوردية وحاسبة الصالة ({clientName})
              </h2>
              <p className="text-xs sm:text-sm text-[#5c6f65]">
                تسجيل عدة أصناف دفعة واحدة أو معرفة الكمية الجاهزة للتعبئة حسب المتوفر بالمخزن
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-[#f4f6f5] border border-[#dce4df] rounded-xl p-1 shrink-0">
            <button
              type="button"
              onClick={() => setSubTab('batch')}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                subTab === 'batch' ? 'bg-[#0f5132] text-white' : 'text-[#354c41]'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              ورقة الوردية
            </button>
            <button
              type="button"
              onClick={() => setSubTab('readiness')}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                subTab === 'readiness' ? 'bg-[#0f5132] text-white' : 'text-[#354c41]'
              }`}
            >
              <Calculator className="w-4 h-4" />
              الجاهز للتعبئة
            </button>
          </div>
        </div>
      </section>

      {subTab === 'batch' ? (
        <form onSubmit={handleBatchSubmit} className="space-y-4">
          {/* Batch Configuration */}
          <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'production', label: 'إنتاج الصالة' },
                  { id: 'receive', label: 'استلام (وارد)' },
                  { id: 'issue', label: 'صرف خامات' },
                  { id: 'loading', label: 'تحميل للعميل' },
                ] as Array<{ id: Exclude<MovementType, 'reset' | 'audit'>; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setBatchType(opt.id);
                    setRowInputs({});
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                    batchType === opt.id
                      ? 'bg-[#0f5132] text-white border-[#0f5132]'
                      : 'bg-[#f8faf9] text-[#354c41] border-[#d6e0db]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#354c41] mb-1">القسم</label>
                {batchType === 'production' || batchType === 'loading' ? (
                  <div className="min-h-[44px] px-3 bg-[#f4f6f5] border border-[#e2e8e5] rounded-xl flex items-center text-sm font-bold text-[#0f5132]">
                    {SECTION_LABELS.finished}
                  </div>
                ) : (
                  <select
                    value={batchSection}
                    onChange={(e) => {
                      setBatchSection(e.target.value as SectionKey);
                      setRowInputs({});
                    }}
                    className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-bold"
                  >
                    <option value="semi">{SECTION_LABELS.semi}</option>
                    <option value="supplies">{SECTION_LABELS.supplies}</option>
                    <option value="packaging">{SECTION_LABELS.packaging}</option>
                    <option value="finished">{SECTION_LABELS.finished}</option>
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#354c41] mb-1">التاريخ</label>
                <input
                  type="date"
                  value={batchDate}
                  onChange={(e) => setBatchDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#354c41] mb-1">
                  بيان الوردية / الملاحظة
                </label>
                <input
                  type="text"
                  value={batchNote}
                  onChange={(e) => setBatchNote(e.target.value)}
                  placeholder="مثال: وردية الصباح"
                  className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm"
                />
              </div>
            </div>

            {batchType === 'production' && (
              <div className="text-xs font-semibold text-[#0f5132] bg-[#edf6f1] border border-[#cce3d6] rounded-xl px-3 py-2">
                تنبيه: تسجيل الإنتاج هنا يخصم تلقائياً من (نصف المصنع + المستلزمات + العلب + الكراتين + الاستيكر) المربوطة بكل صنف.
              </div>
            )}
          </section>

          {/* Multi-Item Grid */}
          <section className="bg-white border border-[#e2e8e5] rounded-2xl overflow-hidden">
            <div className="divide-y divide-[#eef2ef]">
              {batchItems.map((it) => {
                const current = rowInputs[it.id] || {
                  qty: '',
                  unit:
                    batchType === 'production' || batchType === 'loading' ? 'كرتونة' : 'قطعة',
                };
                const pcs = toPieces(current.qty, current.unit, it.perBox, it.perCarton);

                return (
                  <div
                    key={it.id}
                    className={`p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      pcs > 0 ? 'bg-[#f1f8f4]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-extrabold text-[#111c17]">
                        {it.name}
                      </div>
                      <div className="text-xs text-[#5c6f65] font-mono-num">
                        الرصيد الحالي: {fmt(it.balancePieces)} ق · العلبة {fmt(it.perBox)} · الكرتونة{' '}
                        {fmt(it.perCarton)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={current.qty}
                        onChange={(e) => {
                          setBatchError('');
                          setRowInputs((prev) => ({
                            ...prev,
                            [it.id]: { qty: e.target.value, unit: current.unit },
                          }));
                        }}
                        placeholder="0"
                        className="w-24 sm:w-28 min-h-[44px] px-3 bg-white border border-[#cfd9d4] rounded-xl text-base font-extrabold font-mono-num text-center focus:outline-none focus:border-[#0f5132]"
                      />
                      <select
                        value={current.unit}
                        onChange={(e) =>
                          setRowInputs((prev) => ({
                            ...prev,
                            [it.id]: { qty: current.qty, unit: e.target.value as Unit3 },
                          }))
                        }
                        className="min-h-[44px] px-2.5 bg-white border border-[#cfd9d4] rounded-xl text-xs font-bold"
                      >
                        {UNITS_3.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                      <div className="w-24 text-left font-mono-num text-xs font-bold text-[#0f5132]">
                        {pcs > 0 ? `${fmt(pcs)} ق` : '—'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {batchError && (
            <div className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              {batchError}
            </div>
          )}

          {/* Save All Footer */}
          <div className="bg-white border border-[#e2e8e5] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm font-bold text-[#111c17]">
              الأصناف المعبأة:{' '}
              <span className="font-mono-num text-[#0f5132]">
                {fmt(batchSummary.filledCount)}
              </span>{' '}
              صنف · الإجمالي:{' '}
              <span className="font-mono-num text-[#0f5132]">
                {fmt(batchSummary.totalPieces)}
              </span>{' '}
              قطعة
            </div>
            <button
              type="submit"
              disabled={batchSummary.filledCount === 0}
              className="min-h-[48px] px-6 rounded-xl bg-[#0f5132] disabled:opacity-45 hover:bg-[#0c4228] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              حفظ كل الحركات المحددة
            </button>
          </div>
        </form>
      ) : (
        /* Production Readiness Calculator */
        <section className="space-y-3">
          <div className="bg-[#edf6f1] border border-[#cce3d6] rounded-2xl p-3.5 text-xs sm:text-sm text-[#0f5132] font-semibold">
            تحسب هذه الشاشة أقصى كمية يمكنك إنتاجها وتعبئتها الآن لكل صنف بناءً على المتاح في (نصف المصنع + المستلزمات + العلب + الكراتين + الاستيكر).
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {readinessRows.map((row) => {
              const ready = row.maxPieces > 0;
              return (
                <article
                  key={row.finishedItem.id}
                  className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                    ready ? 'border-[#cce3d6]' : 'border-[#e2e8e5]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-extrabold text-[#111c17]">
                          {row.finishedItem.name}
                        </h3>
                        <p className="text-xs text-[#5c6f65] font-mono-num mt-0.5">
                          رصيد التام الحالي: {fmt(row.finishedItem.balancePieces)} قطعة
                        </p>
                      </div>
                      <div className="text-left shrink-0">
                        <div className="text-[11px] text-[#5c6f65]">المتاح للإنتاج</div>
                        <div
                          className={`text-xl font-extrabold font-mono-num ${
                            ready ? 'text-[#0f5132]' : 'text-amber-700'
                          }`}
                        >
                          {fmt(row.maxCartons)} كرتونة
                        </div>
                        <div className="text-[11px] font-mono-num text-[#5c6f65]">
                          ({fmt(row.maxPieces)} قطعة)
                        </div>
                      </div>
                    </div>

                    {/* Bottleneck alert */}
                    <div
                      className={`mt-3 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${
                        ready
                          ? 'bg-[#f1f8f4] text-[#0f5132] border border-[#cce3d6]'
                          : 'bg-amber-50 text-amber-900 border border-amber-200'
                      }`}
                    >
                      {ready ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {ready
                          ? `أقل خامة محددة للكمية: ${row.bottleneckLabel}`
                          : `ينقص خامات: ${row.bottleneckLabel}`}
                      </span>
                    </div>

                    {/* Breakdown of linked components */}
                    <div className="mt-2.5 divide-y divide-[#eef2ef] text-xs">
                      {row.constraints.map((c, idx) => (
                        <div
                          key={idx}
                          className="py-1.5 flex items-center justify-between gap-2 text-[#354c41]"
                        >
                          <span className="truncate">{c.label}</span>
                          <span className="font-mono-num font-bold shrink-0">
                            {fmt(c.rawBalance)} {c.unitHint} (يكفي {fmt(Math.floor(c.maxPieces))} ق)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {ready && (
                    <button
                      type="button"
                      onClick={() => handleQuickProduceFromReadiness(row)}
                      className="min-h-[44px] w-full rounded-xl bg-[#0f5132] hover:bg-[#0c4228] text-white text-xs sm:text-sm font-bold"
                    >
                      تسجيل إنتاج الكمية المتاحة ({fmt(row.maxCartons >= 1 ? row.maxCartons : row.maxPieces)}{' '}
                      {row.maxCartons >= 1 ? 'كرتونة' : 'قطعة'})
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
