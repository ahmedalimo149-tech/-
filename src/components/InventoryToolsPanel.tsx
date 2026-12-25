import React, { useMemo, useState } from 'react';
import { Check, ClipboardCheck, Search, Sliders } from 'lucide-react';
import {
  CLIENT_INFO,
  SECTION_LABELS,
  type ClientId,
  type SectionKey,
  type WarehouseItem,
} from '../types/warehouse';
import { fmt, getTodayIsoDate, parseNum } from '../utils/warehouseMath';
import { SectionIconBox } from './AppIcons';

interface InventoryToolsPanelProps {
  clientId: ClientId;
  allItems: WarehouseItem[];
  onApplyStocktake: (
    adjustments: Array<{ itemId: string; actualPieces: number; workDate: string; note?: string }>,
  ) => void;
  onBulkUpdateSettings: (
    updates: Array<{ itemId: string; perBox: number; perCarton: number; minAlert: number }>,
  ) => void;
}

const SECTION_ORDER: SectionKey[] = ['semi', 'supplies', 'packaging', 'finished'];

export const InventoryToolsPanel: React.FC<InventoryToolsPanelProps> = ({
  clientId,
  allItems,
  onApplyStocktake,
  onBulkUpdateSettings,
}) => {
  const clientName = CLIENT_INFO[clientId].name;
  const [mode, setMode] = useState<'stocktake' | 'bulkSettings'>('stocktake');
  const [sectionFilter, setSectionFilter] = useState<'all' | SectionKey>('all');
  const [search, setSearch] = useState('');
  const [auditDate, setAuditDate] = useState(getTodayIsoDate(0));
  const [auditNote, setAuditNote] = useState('');

  // Stocktake input map: itemId -> string
  const [actualInputs, setActualInputs] = useState<Record<string, string>>({});

  // Bulk settings draft map: itemId -> { perBox, perCarton, minAlert }
  const [draftSettings, setDraftSettings] = useState<
    Record<string, { perBox: string; perCarton: string; minAlert: string }>
  >({});

  const clientItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems
      .filter((it) => {
        if (it.clientId !== clientId) return false;
        if (sectionFilter !== 'all' && it.section !== sectionFilter) return false;
        if (q && !it.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [allItems, clientId, sectionFilter, search]);

  const stocktakeSummary = useMemo(() => {
    const adjustments: Array<{
      itemId: string;
      actualPieces: number;
      workDate: string;
      note?: string;
    }> = [];
    for (const it of clientItems) {
      const raw = actualInputs[it.id];
      if (raw === undefined || raw.trim() === '') continue;
      const actual = parseNum(raw);
      if (Math.abs(actual - it.balancePieces) >= 0.001) {
        adjustments.push({
          itemId: it.id,
          actualPieces: actual,
          workDate: auditDate || getTodayIsoDate(0),
          note: auditNote.trim() || undefined,
        });
      }
    }
    return adjustments;
  }, [clientItems, actualInputs, auditDate, auditNote]);

  const handleSaveStocktake = (e: React.FormEvent) => {
    e.preventDefault();
    if (stocktakeSummary.length === 0) return;
    onApplyStocktake(stocktakeSummary);
    setActualInputs({});
    setAuditNote('');
  };

  const pendingSettingsUpdates = useMemo(() => {
    const updates: Array<{
      itemId: string;
      perBox: number;
      perCarton: number;
      minAlert: number;
    }> = [];

    for (const it of clientItems) {
      const d = draftSettings[it.id];
      if (!d) continue;
      const perBox = Math.max(1, Math.round(parseNum(d.perBox) || 1));
      const perCarton = Math.max(1, Math.round(parseNum(d.perCarton) || 1));
      const minAlert = Math.max(0, Math.round(parseNum(d.minAlert) || 0));
      if (perBox !== it.perBox || perCarton !== it.perCarton || minAlert !== it.minAlert) {
        updates.push({ itemId: it.id, perBox, perCarton, minAlert });
      }
    }
    return updates;
  }, [clientItems, draftSettings]);

  const handleSaveBulkSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingSettingsUpdates.length === 0) return;
    onBulkUpdateSettings(pendingSettingsUpdates);
    setDraftSettings({});
  };

  return (
    <div className="space-y-4">
      {/* Header & Mode Switch */}
      <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SectionIconBox tone="primary" size="md">
              <ClipboardCheck className="w-5 h-5" />
            </SectionIconBox>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111c17]">
                الجرد السريع وتعديل الإعدادات ({clientName})
              </h2>
              <p className="text-xs sm:text-sm text-[#5c6f65]">
                طابق الرصيد الفعلي على الأرض بالنظام أو عدّل تعبئة العلبة والكرتونة وحد النواقص لكل الأصناف
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-[#f4f6f5] border border-[#dce4df] rounded-xl p-1 shrink-0">
            <button
              type="button"
              onClick={() => setMode('stocktake')}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                mode === 'stocktake' ? 'bg-[#0f5132] text-white' : 'text-[#354c41]'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              الجرد الفعلي
            </button>
            <button
              type="button"
              onClick={() => setMode('bulkSettings')}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                mode === 'bulkSettings' ? 'bg-[#0f5132] text-white' : 'text-[#354c41]'
              }`}
            >
              <Sliders className="w-4 h-4" />
              تعديل الوحدات والحدود
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#eef2ef]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5c6f65] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم الصنف..."
              className="w-full min-h-[44px] pr-10 pl-3 bg-[#f8faf9] border border-[#e2e8e5] rounded-xl text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSectionFilter('all')}
              className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold ${
                sectionFilter === 'all'
                  ? 'bg-[#0f5132] text-white border-[#0f5132]'
                  : 'bg-[#f8faf9] text-[#354c41] border-[#e2e8e5]'
              }`}
            >
              الكل
            </button>
            {SECTION_ORDER.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSectionFilter(sec)}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold ${
                  sectionFilter === sec
                    ? 'bg-[#0f5132] text-white border-[#0f5132]'
                    : 'bg-[#f8faf9] text-[#354c41] border-[#e2e8e5]'
                }`}
              >
                {SECTION_LABELS[sec]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {mode === 'stocktake' ? (
        <form onSubmit={handleSaveStocktake} className="space-y-4">
          <div className="bg-white border border-[#e2e8e5] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#354c41] mb-1">تاريخ الجرد</label>
              <input
                type="date"
                value={auditDate}
                onChange={(e) => setAuditDate(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#354c41] mb-1">
                سبب / ملاحظة الجرد (اختياري)
              </label>
              <input
                type="text"
                value={auditNote}
                onChange={(e) => setAuditNote(e.target.value)}
                placeholder="مثال: جرد نهاية الأسبوع"
                className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="bg-white border border-[#e2e8e5] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#f8faf9] border-b border-[#e2e8e5] text-xs text-[#5c6f65]">
                    <th className="py-3 px-3 font-semibold">الصنف</th>
                    <th className="py-3 px-3 font-semibold">القسم</th>
                    <th className="py-3 px-3 font-semibold">رصيد النظام</th>
                    <th className="py-3 px-3 font-semibold">الفعلي على الأرض (قطعة)</th>
                    <th className="py-3 px-3 font-semibold">الفرق</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2ef] text-sm">
                  {clientItems.map((it) => {
                    const raw = actualInputs[it.id] ?? '';
                    const hasVal = raw.trim() !== '';
                    const actual = hasVal ? parseNum(raw) : it.balancePieces;
                    const diff = hasVal ? Math.round((actual - it.balancePieces) * 100) / 100 : 0;

                    return (
                      <tr key={it.id} className={hasVal && diff !== 0 ? 'bg-amber-50/40' : ''}>
                        <td className="py-3 px-3 font-bold text-[#111c17]">{it.name}</td>
                        <td className="py-3 px-3 text-xs text-[#5c6f65]">
                          {SECTION_LABELS[it.section]}
                        </td>
                        <td className="py-3 px-3 font-mono-num font-bold text-[#111c17]">
                          {fmt(it.balancePieces)}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={raw}
                            onChange={(e) =>
                              setActualInputs((prev) => ({ ...prev, [it.id]: e.target.value }))
                            }
                            placeholder={String(it.balancePieces)}
                            className="w-28 sm:w-32 min-h-[42px] px-3 bg-[#f8faf9] border border-[#cfd9d4] rounded-xl text-sm font-extrabold font-mono-num text-center focus:outline-none focus:border-[#0f5132]"
                          />
                        </td>
                        <td
                          className={`py-3 px-3 font-mono-num font-extrabold ${
                            !hasVal
                              ? 'text-[#5c6f65]'
                              : diff > 0
                                ? 'text-[#0f5132]'
                                : diff < 0
                                  ? 'text-red-700'
                                  : 'text-[#0f5132]'
                          }`}
                        >
                          {!hasVal
                            ? '—'
                            : diff === 0
                              ? 'مطابق'
                              : diff > 0
                                ? `+${fmt(diff)}`
                                : fmt(diff)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#e2e8e5] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm font-bold text-[#111c17]">
              عدد الأصناف التي بها فروق سيتم تسويتها:{' '}
              <span className="font-mono-num text-[#0f5132]">
                {fmt(stocktakeSummary.length)}
              </span>
            </div>
            <button
              type="submit"
              disabled={stocktakeSummary.length === 0}
              className="min-h-[48px] px-6 rounded-xl bg-[#0f5132] disabled:opacity-45 hover:bg-[#0c4228] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              اعتماد تسوية الجرد
            </button>
          </div>
        </form>
      ) : (
        /* Bulk Settings Editor */
        <form onSubmit={handleSaveBulkSettings} className="space-y-4">
          <div className="bg-white border border-[#e2e8e5] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#f8faf9] border-b border-[#e2e8e5] text-xs text-[#5c6f65]">
                    <th className="py-3 px-3 font-semibold">الصنف</th>
                    <th className="py-3 px-3 font-semibold">القسم</th>
                    <th className="py-3 px-3 font-semibold">قطع / علبة</th>
                    <th className="py-3 px-3 font-semibold">قطع / كرتونة</th>
                    <th className="py-3 px-3 font-semibold">حد التنبيه (قطعة)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2ef] text-sm">
                  {clientItems.map((it) => {
                    const draft = draftSettings[it.id] || {
                      perBox: String(it.perBox),
                      perCarton: String(it.perCarton),
                      minAlert: String(it.minAlert),
                    };
                    const isDirty = Boolean(draftSettings[it.id]);

                    return (
                      <tr key={it.id} className={isDirty ? 'bg-[#f1f8f4]' : ''}>
                        <td className="py-3 px-3 font-bold text-[#111c17]">{it.name}</td>
                        <td className="py-3 px-3 text-xs text-[#5c6f65]">
                          {SECTION_LABELS[it.section]}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={draft.perBox}
                            onChange={(e) =>
                              setDraftSettings((prev) => ({
                                ...prev,
                                [it.id]: { ...draft, perBox: e.target.value },
                              }))
                            }
                            className="w-24 min-h-[42px] px-2.5 bg-white border border-[#cfd9d4] rounded-xl text-sm font-bold font-mono-num text-center"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={draft.perCarton}
                            onChange={(e) =>
                              setDraftSettings((prev) => ({
                                ...prev,
                                [it.id]: { ...draft, perCarton: e.target.value },
                              }))
                            }
                            className="w-24 min-h-[42px] px-2.5 bg-white border border-[#cfd9d4] rounded-xl text-sm font-bold font-mono-num text-center"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={draft.minAlert}
                            onChange={(e) =>
                              setDraftSettings((prev) => ({
                                ...prev,
                                [it.id]: { ...draft, minAlert: e.target.value },
                              }))
                            }
                            className="w-24 min-h-[42px] px-2.5 bg-white border border-[#cfd9d4] rounded-xl text-sm font-bold font-mono-num text-center"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#e2e8e5] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm font-bold text-[#111c17]">
              الأصناف المعدّلة:{' '}
              <span className="font-mono-num text-[#0f5132]">
                {fmt(pendingSettingsUpdates.length)}
              </span>
            </div>
            <button
              type="submit"
              disabled={pendingSettingsUpdates.length === 0}
              className="min-h-[48px] px-6 rounded-xl bg-[#0f5132] disabled:opacity-45 hover:bg-[#0c4228] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              حفظ كل التعديلات
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
