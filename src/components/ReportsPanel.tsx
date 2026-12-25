import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Printer,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  CLIENT_INFO,
  MOVEMENT_LABELS,
  SECTION_LABELS,
  type ClientId,
  type MovementRecord,
  type SectionKey,
  type WarehouseDatabase,
  type WarehouseItem,
} from '../types/warehouse';
import { downloadCsv, fmt, fromPieces, getTodayIsoDate } from '../utils/warehouseMath';
import { DailyStatementIcon, SectionIconBox } from './AppIcons';

interface ReportsPanelProps {
  activeClientId: ClientId;
  db: WarehouseDatabase;
  onImportDatabase: (nextDb: WarehouseDatabase) => void;
  onResetAllToDefault: () => void;
}

const SECTION_ORDER: SectionKey[] = ['semi', 'supplies', 'packaging', 'finished'];

export const ReportsPanel: React.FC<ReportsPanelProps> = ({
  activeClientId,
  db,
  onImportDatabase,
  onResetAllToDefault,
}) => {
  const [reportClient, setReportClient] = useState<ClientId>(activeClientId);
  const [copiedText, setCopiedText] = useState(false);
  const [backupMessage, setBackupMessage] = useState('');
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const clientItems = useMemo(
    () =>
      db.items
        .filter((it) => it.clientId === reportClient)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [db.items, reportClient],
  );

  const clientMovements = useMemo(
    () => db.movements.filter((m) => m.clientId === reportClient).slice(0, 60),
    [db.movements, reportClient],
  );

  const groupedBySection = useMemo(() => {
    const map: Record<SectionKey, WarehouseItem[]> = {
      semi: [],
      supplies: [],
      packaging: [],
      finished: [],
    };
    for (const it of clientItems) {
      map[it.section].push(it);
    }
    return map;
  }, [clientItems]);

  const handleExportBalancesCsv = () => {
    const headers = [
      'العميل',
      'القسم',
      'الصنف',
      'القطع في العلبة',
      'القطع في الكرتونة',
      'إجمالي الوارد',
      'إجمالي الصادر',
      'الرصيد الحالي (قطعة)',
      'الرصيد بالعلبة',
      'الرصيد بالكرتونة',
      'آخر تاريخ',
    ];
    const rows = clientItems.map((it) => [
      CLIENT_INFO[reportClient].name,
      SECTION_LABELS[it.section],
      it.name,
      it.perBox,
      it.perCarton,
      it.inPieces,
      it.outPieces,
      it.balancePieces,
      Math.round(fromPieces(it.balancePieces, 'علبة', it.perBox, it.perCarton) * 100) / 100,
      Math.round(fromPieces(it.balancePieces, 'كرتونة', it.perBox, it.perCarton) * 100) / 100,
      it.lastDate,
    ]);
    downloadCsv(`balances_${reportClient}_${getTodayIsoDate(0)}.csv`, headers, rows);
  };

  const handleCopyTextSummary = async () => {
    const lines: string[] = [
      `تقرير أرصدة مخزن — عميل: ${CLIENT_INFO[reportClient].name}`,
      `التاريخ: ${getTodayIsoDate(0)}`,
      '--------------------------------',
    ];
    for (const sec of SECTION_ORDER) {
      lines.push(`\n[${SECTION_LABELS[sec]}]`);
      for (const it of groupedBySection[sec]) {
        lines.push(
          `- ${it.name}: الرصيد ${fmt(it.balancePieces)} قطعة (وارد ${fmt(it.inPieces)} / صادر ${fmt(it.outPieces)})`,
        );
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      setBackupMessage('تعذر النسخ التلقائي؛ استخدم زر الطباعة أو التصدير.');
    }
  };

  const handleDownloadJsonBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = `warehouse_backup_${getTodayIsoDate(0)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(href);
    setBackupMessage('تم تنزيل نسخة احتياطية كاملة على جهازك.');
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<WarehouseDatabase>;
      if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.movements)) {
        setBackupMessage('ملف النسخة الاحتياطية غير صالح.');
        return;
      }
      onImportDatabase({
        version: 2,
        activeClientId: parsed.activeClientId === 'alrayes' ? 'alrayes' : 'shintech',
        items: parsed.items,
        movements: parsed.movements,
        vouchers: Array.isArray(parsed.vouchers) ? parsed.vouchers : [],
        undoHistory: Array.isArray(parsed.undoHistory) ? parsed.undoHistory : [],
      });
      setBackupMessage('تم استرجاع النسخة الاحتياطية بنجاح.');
    } catch {
      setBackupMessage('تعذر قراءة الملف. تأكد أنه ملف JSON صحيح.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Action Bar (hidden when printing) */}
      <section className="no-print bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SectionIconBox tone="primary" size="md">
              <DailyStatementIcon className="w-5 h-5" />
            </SectionIconBox>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111c17]">
                التقارير والطباعة والنسخ الاحتياطي
              </h2>
              <p className="text-xs sm:text-sm text-[#5c6f65]">
                تقرير أرصدة وحركات جاهز للطباعة A4 أو التصدير لبرنامج Excel
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(['shintech', 'alrayes'] as ClientId[]).map((cid) => (
              <button
                key={cid}
                type="button"
                onClick={() => setReportClient(cid)}
                className={`min-h-[42px] px-4 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                  reportClient === cid
                    ? 'bg-[#0f5132] text-white border-[#0f5132]'
                    : 'bg-[#f8faf9] text-[#354c41] border-[#d6e0db]'
                }`}
              >
                {CLIENT_INFO[cid].name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[46px] px-4 rounded-xl bg-[#0f5132] hover:bg-[#0c4228] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            طباعة التقرير / حفظ PDF
          </button>

          <button
            type="button"
            onClick={handleExportBalancesCsv}
            className="min-h-[46px] px-4 rounded-xl bg-[#f4f6f5] hover:bg-[#e5ece8] border border-[#cfd9d4] text-[#111c17] text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 text-[#0f5132]" />
            تصدير الأرصدة (CSV)
          </button>

          <button
            type="button"
            onClick={handleCopyTextSummary}
            className="min-h-[46px] px-4 rounded-xl bg-[#f4f6f5] hover:bg-[#e5ece8] border border-[#cfd9d4] text-[#111c17] text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            {copiedText ? (
              <>
                <Check className="w-4 h-4 text-[#0f5132]" />
                تم نسخ التقرير!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#0f5132]" />
                نسخ ملخص نصي
              </>
            )}
          </button>
        </div>
      </section>

      {/* Printable Report Sheet */}
      <section className="bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#e2e8e5]">
          <div>
            <h3 className="text-lg font-extrabold text-[#111c17]">
              كشف أرصدة مخزن المصنع — عميل: {CLIENT_INFO[reportClient].name}
            </h3>
            <p className="text-xs text-[#5c6f65] font-mono-num mt-0.5">
              تاريخ التقرير: {getTodayIsoDate(0)} • إجمالي الأصناف: {fmt(clientItems.length)}
            </p>
          </div>
        </div>

        {SECTION_ORDER.map((sec) => {
          const list = groupedBySection[sec];
          const secBalance = list.reduce((s, it) => s + it.balancePieces, 0);

          return (
            <div key={sec} className="print-break-inside-avoid space-y-2">
              <div className="flex items-center justify-between bg-[#f4f6f5] px-3 py-2 rounded-xl border border-[#e2e8e5]">
                <h4 className="text-sm font-extrabold text-[#111c17]">{SECTION_LABELS[sec]}</h4>
                <span className="text-xs font-bold font-mono-num text-[#0f5132]">
                  إجمالي الرصيد: {fmt(secBalance)} قطعة
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#e2e8e5] text-[#5c6f65]">
                      <th className="py-2 px-2.5 font-semibold">الصنف</th>
                      <th className="py-2 px-2.5 font-semibold">علبة / كرتونة</th>
                      <th className="py-2 px-2.5 font-semibold">وارد</th>
                      <th className="py-2 px-2.5 font-semibold">صادر</th>
                      <th className="py-2 px-2.5 font-semibold">المتبقي (قطعة)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2ef]">
                    {list.map((it) => (
                      <tr key={it.id}>
                        <td className="py-2 px-2.5 font-bold text-[#111c17]">{it.name}</td>
                        <td className="py-2 px-2.5 font-mono-num text-[#5c6f65]">
                          {fmt(it.perBox)} / {fmt(it.perCarton)}
                        </td>
                        <td className="py-2 px-2.5 font-mono-num text-[#0f5132]">
                          {fmt(it.inPieces)}
                        </td>
                        <td className="py-2 px-2.5 font-mono-num text-neutral-700">
                          {fmt(it.outPieces)}
                        </td>
                        <td className="py-2 px-2.5 font-mono-num font-extrabold text-[#111c17]">
                          {fmt(it.balancePieces)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {clientMovements.length > 0 && (
          <div className="print-break-inside-avoid space-y-2 pt-2">
            <h4 className="text-sm font-extrabold text-[#111c17]">
              آخر الحركات المسجلة ({fmt(clientMovements.length)})
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#e2e8e5] text-[#5c6f65] bg-[#f8faf9]">
                    <th className="py-2 px-2.5 font-semibold">التاريخ</th>
                    <th className="py-2 px-2.5 font-semibold">القسم</th>
                    <th className="py-2 px-2.5 font-semibold">الصنف</th>
                    <th className="py-2 px-2.5 font-semibold">الحركة</th>
                    <th className="py-2 px-2.5 font-semibold">الكمية بالقطعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2ef]">
                  {clientMovements.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 px-2.5 font-mono-num">{m.workDate}</td>
                      <td className="py-2 px-2.5">{SECTION_LABELS[m.section]}</td>
                      <td className="py-2 px-2.5 font-bold">{m.itemName}</td>
                      <td className="py-2 px-2.5">{MOVEMENT_LABELS[m.type]}</td>
                      <td className="py-2 px-2.5 font-mono-num font-bold">
                        {m.signedPieces > 0 ? `+${fmt(m.signedPieces)}` : fmt(m.signedPieces)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* LocalStorage Backup & Factory Reset (hidden when printing) */}
      <section className="no-print bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-base font-extrabold text-[#111c17]">
          إدارة بيانات الجهاز (بدون إنترنت)
        </h3>
        <p className="text-xs text-[#5c6f65]">
          كل البيانات محفوظة تلقائياً على هذا الجهاز. يمكنك تنزيل نسخة احتياطية أو استرجاعها في أي وقت.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="min-h-[44px] px-4 rounded-xl bg-[#f4f6f5] hover:bg-[#e5ece8] border border-[#cfd9d4] text-xs sm:text-sm font-bold text-[#111c17] inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-[#0f5132]" />
            تنزيل نسخة احتياطية (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl bg-[#f4f6f5] hover:bg-[#e5ece8] border border-[#cfd9d4] text-xs sm:text-sm font-bold text-[#111c17] inline-flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-[#0f5132]" />
            استرجاع نسخة احتياطية
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJsonFile}
            className="hidden"
          />

          {!confirmFactoryReset ? (
            <button
              type="button"
              onClick={() => setConfirmFactoryReset(true)}
              className="min-h-[44px] px-4 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-xs sm:text-sm font-bold text-red-800 inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              إعادة ضبط القيم الافتراضية
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
              <span className="text-xs font-bold text-red-900">
                سيتم مسح كل الحركات والأرصدة الحالية؟
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetAllToDefault();
                  setConfirmFactoryReset(false);
                  setBackupMessage('تمت إعادة ضبط الأصناف الافتراضية بنجاح.');
                }}
                className="min-h-[34px] px-3 rounded-lg bg-red-600 text-white text-xs font-bold"
              >
                نعم، أعد الضبط
              </button>
              <button
                type="button"
                onClick={() => setConfirmFactoryReset(false)}
                className="min-h-[34px] px-3 rounded-lg bg-white border border-red-300 text-red-900 text-xs font-bold"
              >
                إلغاء
              </button>
            </div>
          )}
        </div>

        {backupMessage && (
          <div className="text-xs font-bold text-[#0f5132] bg-[#edf6f1] border border-[#cce3d6] rounded-xl px-3 py-2">
            {backupMessage}
          </div>
        )}
      </section>
    </div>
  );
};
