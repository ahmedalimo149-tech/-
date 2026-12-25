import React, { useMemo, useState } from 'react';
import { Download, RotateCcw, Search } from 'lucide-react';
import {
  CLIENT_INFO,
  MOVEMENT_LABELS,
  SECTION_LABELS,
  type ClientId,
  type MovementRecord,
  type MovementType,
  type SectionKey,
} from '../types/warehouse';
import { downloadCsv, fmt, getTodayIsoDate } from '../utils/warehouseMath';
import { MovementsLedgerIcon, SectionIconBox } from './AppIcons';

interface MovementsLedgerPanelProps {
  activeClientId: ClientId;
  movements: MovementRecord[];
  latestUndoLabel?: string;
  onUndoLast?: () => void;
}

export const MovementsLedgerPanel: React.FC<MovementsLedgerPanelProps> = ({
  activeClientId,
  movements,
  latestUndoLabel,
  onUndoLast,
}) => {
  const [clientScope, setClientScope] = useState<'active' | 'all'>('active');
  const [typeFilter, setTypeFilter] = useState<'all' | MovementType>('all');
  const [sectionFilter, setSectionFilter] = useState<'all' | SectionKey>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const today = getTodayIsoDate(0);
  const yesterday = getTodayIsoDate(-1);

  const filteredMovements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movements
      .filter((m) => {
        if (clientScope === 'active' && m.clientId !== activeClientId) return false;
        if (typeFilter !== 'all' && m.type !== typeFilter) return false;
        if (sectionFilter !== 'all' && m.section !== sectionFilter) return false;
        if (dateFilter && m.workDate !== dateFilter) return false;
        if (q) {
          const hay = `${m.itemName} ${m.note} ${m.autoDeductedName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const byDate = b.workDate.localeCompare(a.workDate);
        if (byDate !== 0) return byDate;
        return b.createdAtIso.localeCompare(a.createdAtIso);
      });
  }, [movements, clientScope, activeClientId, typeFilter, sectionFilter, dateFilter, searchQuery]);

  const totals = useMemo(() => {
    let added = 0;
    let deducted = 0;
    for (const m of filteredMovements) {
      if (m.signedPieces > 0) added += m.signedPieces;
      if (m.signedPieces < 0) deducted += Math.abs(m.signedPieces);
    }
    return { added, deducted };
  }, [filteredMovements]);

  const handleExportCsv = () => {
    const headers = [
      'التاريخ',
      'العميل',
      'القسم',
      'الصنف',
      'نوع الحركة',
      'الكمية المدخلة',
      'الوحدة',
      'الصافي بالقطعة',
      'ملاحظات',
    ];
    const rows = filteredMovements.map((m) => [
      m.workDate,
      CLIENT_INFO[m.clientId].name,
      SECTION_LABELS[m.section],
      m.itemName,
      MOVEMENT_LABELS[m.type],
      m.qtyInput,
      m.unit,
      m.signedPieces,
      m.note || '',
    ]);
    downloadCsv(`movements_${dateFilter || 'all'}.csv`, headers, rows);
  };

  return (
    <div className="space-y-4">
      <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SectionIconBox tone="primary" size="md">
              <MovementsLedgerIcon className="w-5 h-5" />
            </SectionIconBox>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111c17]">
                سجل الحركات اليومية
              </h2>
              <p className="text-xs sm:text-sm text-[#5c6f65]">
                كل حركات الاستلام وإنتاج الصالة والتحميل والصرف مرتبة بالتاريخ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {latestUndoLabel && onUndoLast && (
              <button
                type="button"
                onClick={onUndoLast}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                تراجع: {latestUndoLabel}
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredMovements.length === 0}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0f5132] disabled:opacity-45 hover:bg-[#0c4228] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              تصدير السجل (CSV)
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-[#eef2ef]">
          <div className="bg-[#f8faf9] border border-[#e4ebe7] rounded-xl p-3">
            <div className="text-xs text-[#5c6f65]">عدد الحركات</div>
            <div className="text-lg sm:text-xl font-extrabold font-mono-num text-[#111c17] mt-0.5">
              {fmt(filteredMovements.length)}
            </div>
          </div>
          <div className="bg-[#f1f8f4] border border-[#cce3d6] rounded-xl p-3">
            <div className="text-xs text-[#5c6f65]">إجمالي المضاف (قطعة)</div>
            <div className="text-lg sm:text-xl font-extrabold font-mono-num text-[#0f5132] mt-0.5">
              +{fmt(totals.added)}
            </div>
          </div>
          <div className="bg-[#f8faf9] border border-[#e4ebe7] rounded-xl p-3">
            <div className="text-xs text-[#5c6f65]">إجمالي المخصوم (قطعة)</div>
            <div className="text-lg sm:text-xl font-extrabold font-mono-num text-red-700 mt-0.5">
              -{fmt(totals.deducted)}
            </div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#5c6f65] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث باسم الصنف أو الملاحظة..."
              className="w-full min-h-[44px] pr-10 pl-3 bg-[#f8faf9] border border-[#e2e8e5] rounded-xl text-sm focus:outline-none focus:border-[#0f5132]"
            />
          </div>

          <select
            value={clientScope}
            onChange={(e) => setClientScope(e.target.value as 'active' | 'all')}
            className="min-h-[44px] px-3 bg-[#f8faf9] border border-[#e2e8e5] rounded-xl text-xs font-bold text-[#111c17]"
          >
            <option value="active">عميل: {CLIENT_INFO[activeClientId].name} فقط</option>
            <option value="all">جميع العملاء (شن تك + الريس)</option>
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value as 'all' | SectionKey)}
            className="min-h-[44px] px-3 bg-[#f8faf9] border border-[#e2e8e5] rounded-xl text-xs font-bold text-[#111c17]"
          >
            <option value="all">كل الأقسام</option>
            <option value="semi">{SECTION_LABELS.semi}</option>
            <option value="supplies">{SECTION_LABELS.supplies}</option>
            <option value="packaging">{SECTION_LABELS.packaging}</option>
            <option value="finished">{SECTION_LABELS.finished}</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | MovementType)}
            className="min-h-[44px] px-3 bg-[#f8faf9] border border-[#e2e8e5] rounded-xl text-xs font-bold text-[#111c17]"
          >
            <option value="all">كل أنواع الحركات</option>
            <option value="receive">{MOVEMENT_LABELS.receive}</option>
            <option value="production">{MOVEMENT_LABELS.production}</option>
            <option value="loading">{MOVEMENT_LABELS.loading}</option>
            <option value="issue">{MOVEMENT_LABELS.issue}</option>
            <option value="audit">{MOVEMENT_LABELS.audit}</option>
            <option value="reset">{MOVEMENT_LABELS.reset}</option>
          </select>
        </div>

        {/* Date Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDateFilter('')}
            className={`min-h-[38px] px-3 rounded-lg border text-xs font-bold ${
              dateFilter === ''
                ? 'bg-[#0f5132] text-white border-[#0f5132]'
                : 'bg-[#f8faf9] text-[#354c41] border-[#e2e8e5]'
            }`}
          >
            كل الأيام
          </button>
          <button
            type="button"
            onClick={() => setDateFilter(today)}
            className={`min-h-[38px] px-3 rounded-lg border text-xs font-bold ${
              dateFilter === today
                ? 'bg-[#0f5132] text-white border-[#0f5132]'
                : 'bg-[#f8faf9] text-[#354c41] border-[#e2e8e5]'
            }`}
          >
            اليوم ({today})
          </button>
          <button
            type="button"
            onClick={() => setDateFilter(yesterday)}
            className={`min-h-[38px] px-3 rounded-lg border text-xs font-bold ${
              dateFilter === yesterday
                ? 'bg-[#0f5132] text-white border-[#0f5132]'
                : 'bg-[#f8faf9] text-[#354c41] border-[#e2e8e5]'
            }`}
          >
            أمس ({yesterday})
          </button>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="min-h-[38px] px-2.5 bg-[#f8faf9] border border-[#e2e8e5] rounded-lg text-xs font-mono-num"
          />
        </div>
      </section>

      {/* Movements List */}
      <section className="bg-white border border-[#e2e8e5] rounded-2xl overflow-hidden">
        {filteredMovements.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-bold text-[#354c41]">لا توجد حركات مسجلة في هذا الفلتر</p>
            <p className="text-xs text-[#5c6f65] mt-1">
              ابدأ بتسجيل استلام أو إنتاج صالة أو تحميل من أي قسم لتظهر الحركات هنا تلقائياً
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#f8faf9] border-b border-[#e2e8e5] text-xs text-[#5c6f65]">
                  <th className="py-3 px-3 font-semibold">التاريخ</th>
                  <th className="py-3 px-3 font-semibold">العميل / القسم</th>
                  <th className="py-3 px-3 font-semibold">الصنف</th>
                  <th className="py-3 px-3 font-semibold">الحركة</th>
                  <th className="py-3 px-3 font-semibold">المدخل</th>
                  <th className="py-3 px-3 font-semibold">التأثير (قطعة)</th>
                  <th className="py-3 px-3 font-semibold">ملاحظات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef] text-sm">
                {filteredMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-[#f8faf9]">
                    <td className="py-3 px-3 font-mono-num text-xs text-[#354c41] whitespace-nowrap">
                      {m.workDate}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <div className="font-bold text-[#111c17]">
                        {CLIENT_INFO[m.clientId].name}
                      </div>
                      <div className="text-[#5c6f65]">{SECTION_LABELS[m.section]}</div>
                    </td>
                    <td className="py-3 px-3 font-bold text-[#111c17]">{m.itemName}</td>
                    <td className="py-3 px-3 text-xs font-semibold text-[#354c41]">
                      {MOVEMENT_LABELS[m.type]}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-xs text-[#354c41] whitespace-nowrap">
                      {fmt(m.qtyInput)} {m.unit}
                    </td>
                    <td
                      className={`py-3 px-3 font-mono-num font-extrabold whitespace-nowrap ${
                        m.signedPieces > 0
                          ? 'text-[#0f5132]'
                          : m.signedPieces < 0
                            ? 'text-red-700'
                            : 'text-neutral-600'
                      }`}
                    >
                      {m.signedPieces > 0 ? `+${fmt(m.signedPieces)}` : fmt(m.signedPieces)}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#5c6f65] max-w-xs">
                      {m.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
