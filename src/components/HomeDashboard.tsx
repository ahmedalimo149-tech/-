import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  PackageCheck,
} from 'lucide-react';
import {
  CLIENT_INFO,
  MOVEMENT_LABELS,
  SECTION_LABELS,
  type ActiveTab,
  type ClientId,
  type MovementRecord,
  type SectionKey,
  type WarehouseItem,
} from '../types/warehouse';
import { fmt, getTodayIsoDate } from '../utils/warehouseMath';
import {
  ClientBadgeIcon,
  FinishedWarehouseIcon,
  PackagingRawIcon,
  SectionIconBox,
  SemiFinishedIcon,
  SuppliesIcon,
} from './AppIcons';

interface HomeDashboardProps {
  activeClientId: ClientId;
  items: WarehouseItem[];
  movements: MovementRecord[];
  onSelectClient: (clientId: ClientId) => void;
  onNavigateTab: (tab: ActiveTab, subTab?: 'batch' | 'readiness') => void;
}

const SECTION_ORDER: SectionKey[] = ['semi', 'supplies', 'packaging', 'finished'];

function getSectionIcon(section: SectionKey, className = 'w-5 h-5') {
  switch (section) {
    case 'semi':
      return <SemiFinishedIcon className={className} />;
    case 'supplies':
      return <SuppliesIcon className={className} />;
    case 'packaging':
      return <PackagingRawIcon className={className} />;
    case 'finished':
      return <FinishedWarehouseIcon className={className} />;
  }
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  activeClientId,
  items,
  movements,
  onSelectClient,
  onNavigateTab,
}) => {
  const today = getTodayIsoDate(0);
  const [summaryFilterSection, setSummaryFilterSection] = useState<'all' | SectionKey>('all');

  const clientStats = useMemo(() => {
    const buildForClient = (cid: ClientId) => {
      const cItems = items.filter((it) => it.clientId === cid);
      const lowAlerts = cItems.filter(
        (it) => it.balancePieces < 0 || (it.minAlert > 0 && it.balancePieces <= it.minAlert),
      );
      const finishedTotal = cItems
        .filter((it) => it.section === 'finished')
        .reduce((acc, it) => acc + it.balancePieces, 0);
      const semiTotal = cItems
        .filter((it) => it.section === 'semi')
        .reduce((acc, it) => acc + it.balancePieces, 0);

      return {
        itemCount: cItems.length,
        lowAlertsCount: lowAlerts.length,
        finishedTotal,
        semiTotal,
      };
    };

    return {
      shintech: buildForClient('shintech'),
      alrayes: buildForClient('alrayes'),
    };
  }, [items]);

  const activeItems = useMemo(
    () =>
      items
        .filter((it) => it.clientId === activeClientId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [items, activeClientId],
  );

  const lowStockItems = useMemo(
    () =>
      activeItems.filter(
        (it) => it.balancePieces < 0 || (it.minAlert > 0 && it.balancePieces <= it.minAlert),
      ),
    [activeItems],
  );

  const sectionSummaries = useMemo(() => {
    return SECTION_ORDER.map((section) => {
      const secItems = activeItems.filter((it) => it.section === section);
      const totalBalance = secItems.reduce((sum, it) => sum + it.balancePieces, 0);
      const totalIn = secItems.reduce((sum, it) => sum + it.inPieces, 0);
      const totalOut = secItems.reduce((sum, it) => sum + it.outPieces, 0);
      const todayMoves = movements.filter(
        (m) => m.clientId === activeClientId && m.section === section && m.workDate === today,
      ).length;
      const alertCount = secItems.filter(
        (it) => it.balancePieces < 0 || (it.minAlert > 0 && it.balancePieces <= it.minAlert),
      ).length;

      return {
        section,
        label: SECTION_LABELS[section],
        count: secItems.length,
        totalBalance,
        totalIn,
        totalOut,
        todayMoves,
        alertCount,
      };
    });
  }, [activeItems, activeClientId, movements, today]);

  const filteredSummaryItems = useMemo(() => {
    if (summaryFilterSection === 'all') return activeItems;
    return activeItems.filter((it) => it.section === summaryFilterSection);
  }, [activeItems, summaryFilterSection]);

  const recentClientMovements = useMemo(
    () => movements.filter((m) => m.clientId === activeClientId).slice(0, 6),
    [movements, activeClientId],
  );

  const activeClientMeta = CLIENT_INFO[activeClientId];

  return (
    <div className="space-y-5">
      {/* 1. First Screen: Client Selection Cards */}
      <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#111c17]">
              اختر العميل للمتابعة
            </h2>
            <p className="text-xs sm:text-sm text-[#5c6f65] mt-0.5">
              كل عميل مفصول تماماً بأقسامه الأربعة: نصف مصنع، مستلزمات، تعبئة وتغليف، والمنتج التام
            </p>
          </div>
          <div className="text-xs font-semibold text-[#0f5132] bg-[#edf6f1] border border-[#cce3d6] px-3 py-1.5 rounded-lg">
            الحفظ تلقائي على الجهاز
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {(['shintech', 'alrayes'] as ClientId[]).map((cid) => {
            const meta = CLIENT_INFO[cid];
            const stats = clientStats[cid];
            const isSelected = activeClientId === cid;

            return (
              <button
                key={cid}
                type="button"
                onClick={() => onSelectClient(cid)}
                className={`w-full text-right rounded-xl p-4 border-2 transition-all min-h-[112px] flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#f1f8f4] border-[#0f5132] shadow-sm'
                    : 'bg-white border-[#e2e8e5] hover:border-[#b9cec3]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#0f5132] border-[#0f5132] text-white'
                          : 'bg-[#f4f6f5] border-[#dde5e0] text-[#354c41]'
                      }`}
                    >
                      <ClientBadgeIcon className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg sm:text-xl font-extrabold text-[#111c17]">
                          {meta.name}
                        </span>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f5132] bg-[#d9efe2] px-2 py-0.5 rounded-md">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            محدد الآن
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5c6f65] mt-0.5">{meta.subtitle}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-[#e2e8e5]/80 text-center">
                  <div className="bg-white/80 rounded-lg py-1.5 px-2 border border-[#e6ece9]">
                    <div className="text-[11px] text-[#5c6f65]">نصف مصنع</div>
                    <div className="text-sm font-bold font-mono-num text-[#111c17] mt-0.5">
                      {fmt(stats.semiTotal)}
                    </div>
                  </div>
                  <div className="bg-white/80 rounded-lg py-1.5 px-2 border border-[#e6ece9]">
                    <div className="text-[11px] text-[#5c6f65]">منتج تام</div>
                    <div className="text-sm font-bold font-mono-num text-[#0f5132] mt-0.5">
                      {fmt(stats.finishedTotal)}
                    </div>
                  </div>
                  <div
                    className={`rounded-lg py-1.5 px-2 border ${
                      stats.lowAlertsCount > 0
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-white/80 border-[#e6ece9]'
                    }`}
                  >
                    <div className="text-[11px] text-[#5c6f65]">نواقص</div>
                    <div
                      className={`text-sm font-bold font-mono-num mt-0.5 ${
                        stats.lowAlertsCount > 0 ? 'text-amber-700' : 'text-[#111c17]'
                      }`}
                    >
                      {fmt(stats.lowAlertsCount)}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Factory Workflow Shortcuts */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigateTab('operations', 'batch')}
          className="min-h-[58px] bg-white hover:border-[#0f5132] border border-[#e2e8e5] rounded-2xl px-3.5 py-3 text-right flex items-center gap-3 transition-colors"
        >
          <SectionIconBox tone="primary" size="sm">
            <ClipboardList className="w-4 h-4" />
          </SectionIconBox>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-[#111c17] truncate">
              ورقة الوردية
            </div>
            <div className="text-[11px] text-[#5c6f65] truncate">إدخال مجمّع</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('operations', 'readiness')}
          className="min-h-[58px] bg-white hover:border-[#0f5132] border border-[#e2e8e5] rounded-2xl px-3.5 py-3 text-right flex items-center gap-3 transition-colors"
        >
          <SectionIconBox tone="primary" size="sm">
            <Calculator className="w-4 h-4" />
          </SectionIconBox>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-[#111c17] truncate">
              الجاهز للتعبئة
            </div>
            <div className="text-[11px] text-[#5c6f65] truncate">حاسبة الخامات</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('vouchers')}
          className="min-h-[58px] bg-white hover:border-[#0f5132] border border-[#e2e8e5] rounded-2xl px-3.5 py-3 text-right flex items-center gap-3 transition-colors"
        >
          <SectionIconBox tone="neutral" size="sm">
            <FileText className="w-4 h-4" />
          </SectionIconBox>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-[#111c17] truncate">
              أذون التحميل
            </div>
            <div className="text-[11px] text-[#5c6f65] truncate">بوليصة + واتساب</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('inventory')}
          className="min-h-[58px] bg-white hover:border-[#0f5132] border border-[#e2e8e5] rounded-2xl px-3.5 py-3 text-right flex items-center gap-3 transition-colors"
        >
          <SectionIconBox tone="neutral" size="sm">
            <ClipboardCheck className="w-4 h-4" />
          </SectionIconBox>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-[#111c17] truncate">
              الجرد والحدود
            </div>
            <div className="text-[11px] text-[#5c6f65] truncate">تسوية وتعديل سريع</div>
          </div>
        </button>
      </section>

      {/* 2. Low-Stock Alerts Banner */}
      {lowStockItems.length > 0 && (
        <section className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5 text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
              <h3 className="text-sm sm:text-base font-bold">
                تنبيه نواقص عميل ({activeClientMeta.name}) — {fmt(lowStockItems.length)} صنف
              </h3>
            </div>
            <span className="text-xs text-amber-800 font-medium">
              أصناف وصلت أو نزلت عن حد التنبيه المحدد
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {lowStockItems.slice(0, 9).map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => onNavigateTab(it.section)}
                className="flex items-center justify-between gap-2 bg-white border border-amber-200 hover:border-amber-400 rounded-xl px-3.5 py-2.5 text-right transition-colors min-h-[48px]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#111c17] truncate">{it.name}</div>
                  <div className="text-[11px] text-[#5c6f65]">
                    {SECTION_LABELS[it.section]} • الحد: {fmt(it.minAlert)}
                  </div>
                </div>
                <div
                  className={`text-base font-extrabold font-mono-num shrink-0 ${
                    it.balancePieces < 0 ? 'text-red-700' : 'text-amber-700'
                  }`}
                >
                  {fmt(it.balancePieces)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. Four Sections Grid for Active Client */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-[#111c17]">
            أقسام عميل: <span className="text-[#0f5132]">{activeClientMeta.name}</span>
          </h3>
          <span className="text-xs text-[#5c6f65]">اضغط على أي قسم للتسجيل الفوري</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {sectionSummaries.map((sec) => (
            <button
              key={sec.section}
              type="button"
              onClick={() => onNavigateTab(sec.section)}
              className="bg-white border border-[#e2e8e5] hover:border-[#0f5132] rounded-2xl p-4 text-right transition-all flex flex-col justify-between min-h-[144px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <SectionIconBox
                    tone={sec.section === 'finished' ? 'primary' : sec.alertCount > 0 ? 'amber' : 'neutral'}
                    size="md"
                  >
                    {getSectionIcon(sec.section, 'w-5 h-5')}
                  </SectionIconBox>
                  <div>
                    <div className="text-base font-bold text-[#111c17]">{sec.label}</div>
                    <div className="text-xs text-[#5c6f65]">{fmt(sec.count)} صنف</div>
                  </div>
                </div>
                <ArrowLeft className="w-4 h-4 text-[#5c6f65] shrink-0 mt-1" />
              </div>

              <div className="mt-4">
                <div className="text-xs text-[#5c6f65]">إجمالي الرصيد الحالي (قطعة)</div>
                <div className="text-2xl sm:text-3xl font-extrabold font-mono-num text-[#111c17] mt-0.5">
                  {fmt(sec.totalBalance)}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-3 mt-3 border-t border-[#eef2ef] text-[#5c6f65]">
                <span>
                  وارد: <strong className="font-mono-num text-[#0f5132]">{fmt(sec.totalIn)}</strong>
                </span>
                <span>
                  صادر: <strong className="font-mono-num text-neutral-800">{fmt(sec.totalOut)}</strong>
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Quick Balance Summary Across All Items */}
      <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <SectionIconBox tone="primary" size="sm">
              <PackageCheck className="w-4 h-4" />
            </SectionIconBox>
            <div>
              <h3 className="text-base font-bold text-[#111c17]">
                ملخص أرصدة كل الأصناف ({activeClientMeta.name})
              </h3>
              <p className="text-xs text-[#5c6f65]">
                عرض فوري للوارد والصادر والرصيد المتبقي لكل صنف
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSummaryFilterSection('all')}
              className={`px-3 py-2 rounded-lg text-xs font-bold min-h-[40px] border transition-colors ${
                summaryFilterSection === 'all'
                  ? 'bg-[#0f5132] text-white border-[#0f5132]'
                  : 'bg-[#f4f6f5] text-[#354c41] border-[#dde5e0] hover:bg-[#e8eeea]'
              }`}
            >
              الكل ({fmt(activeItems.length)})
            </button>
            {SECTION_ORDER.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSummaryFilterSection(sec)}
                className={`px-3 py-2 rounded-lg text-xs font-bold min-h-[40px] border transition-colors ${
                  summaryFilterSection === sec
                    ? 'bg-[#0f5132] text-white border-[#0f5132]'
                    : 'bg-[#f4f6f5] text-[#354c41] border-[#dde5e0] hover:bg-[#e8eeea]'
                }`}
              >
                {SECTION_LABELS[sec]}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#e2e8e5] text-xs text-[#5c6f65] bg-[#f8faf9]">
                <th className="py-2.5 px-3 font-semibold">الصنف</th>
                <th className="py-2.5 px-3 font-semibold">القسم</th>
                <th className="py-2.5 px-3 font-semibold">وارد</th>
                <th className="py-2.5 px-3 font-semibold">صادر</th>
                <th className="py-2.5 px-3 font-semibold">الرصيد (قطعة)</th>
                <th className="py-2.5 px-3 font-semibold">بالكرتونة / العلبة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2ef] text-sm">
              {filteredSummaryItems.map((it) => {
                const isLow =
                  it.balancePieces < 0 || (it.minAlert > 0 && it.balancePieces <= it.minAlert);
                const cartons = it.perCarton > 0 ? Math.floor(it.balancePieces / it.perCarton) : 0;
                const boxes = it.perBox > 0 ? Math.floor(it.balancePieces / it.perBox) : 0;

                return (
                  <tr
                    key={it.id}
                    onClick={() => onNavigateTab(it.section)}
                    className={`cursor-pointer transition-colors ${
                      isLow ? 'bg-amber-50/50 hover:bg-amber-50' : 'hover:bg-[#f7faf8]'
                    }`}
                  >
                    <td className="py-3 px-3 font-bold text-[#111c17]">{it.name}</td>
                    <td className="py-3 px-3 text-xs text-[#5c6f65]">
                      {SECTION_LABELS[it.section]}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-[#0f5132] font-semibold">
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
                    <td className="py-3 px-3 text-xs font-mono-num text-[#5c6f65]">
                      {it.perCarton > 1 ? `${fmt(cartons)} كرتونة • ` : ''}
                      {it.perBox > 1 ? `${fmt(boxes)} علبة` : 'بالقطعة'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Recent Activity Preview */}
      {recentClientMovements.length > 0 && (
        <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-base font-bold text-[#111c17]">
              آخر الحركات المسجلة ({activeClientMeta.name})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('movements')}
              className="text-xs font-bold text-[#0f5132] hover:underline py-1.5 px-2"
            >
              عرض كل السجل ←
            </button>
          </div>
          <div className="divide-y divide-[#eef2ef]">
            {recentClientMovements.map((mov) => (
              <div
                key={mov.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-bold text-[#111c17]">{mov.itemName}</span>
                  <span className="text-xs text-[#5c6f65] mx-2">•</span>
                  <span className="text-xs font-semibold text-[#354c41]">
                    {MOVEMENT_LABELS[mov.type]}
                  </span>
                  <span className="text-xs text-[#5c6f65] mx-2">•</span>
                  <span className="text-xs text-[#5c6f65] font-mono-num">{mov.workDate}</span>
                </div>
                <div
                  className={`font-mono-num font-bold ${
                    mov.signedPieces > 0
                      ? 'text-[#0f5132]'
                      : mov.signedPieces < 0
                        ? 'text-red-700'
                        : 'text-neutral-600'
                  }`}
                >
                  {mov.signedPieces > 0 ? `+${fmt(mov.signedPieces)}` : fmt(mov.signedPieces)} قطعة
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
