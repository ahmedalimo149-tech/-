import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  CLIENT_INFO,
  SECTION_LABELS,
  type ClientId,
  type SectionKey,
  type Unit3,
  type VoucherLine,
  type VoucherType,
  type WarehouseItem,
  type WarehouseVoucher,
} from '../types/warehouse';
import {
  UNITS_3,
  fmt,
  getTodayIsoDate,
  parseNum,
  toPieces,
} from '../utils/warehouseMath';
import { DispatchTruckIcon, InboundIcon, SectionIconBox } from './AppIcons';

interface VouchersPanelProps {
  clientId: ClientId;
  allItems: WarehouseItem[];
  vouchers: WarehouseVoucher[];
  onCreateVoucher: (params: {
    clientId: ClientId;
    type: VoucherType;
    workDate: string;
    driverOrSupplier: string;
    vehicleNumber: string;
    note: string;
    lines: VoucherLine[];
  }) => WarehouseVoucher;
}

interface DraftLine {
  key: string;
  section: SectionKey;
  itemId: string;
  qty: string;
  unit: Unit3;
}

export const VouchersPanel: React.FC<VouchersPanelProps> = ({
  clientId,
  allItems,
  vouchers,
  onCreateVoucher,
}) => {
  const clientName = CLIENT_INFO[clientId].name;
  const [voucherType, setVoucherType] = useState<VoucherType>('loading');
  const [workDate, setWorkDate] = useState(getTodayIsoDate(0));
  const [driverOrSupplier, setDriverOrSupplier] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [printVoucher, setPrintVoucher] = useState<WarehouseVoucher | null>(null);

  const clientItems = useMemo(
    () =>
      allItems
        .filter((it) => it.clientId === clientId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allItems, clientId],
  );

  const createEmptyDraftLine = (sec: SectionKey): DraftLine => {
    const first = clientItems.find((it) => it.section === sec) || clientItems[0];
    return {
      key: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      section: sec,
      itemId: first?.id || '',
      qty: '',
      unit: sec === 'finished' ? 'كرتونة' : 'قطعة',
    };
  };

  const [lines, setLines] = useState<DraftLine[]>(() => [createEmptyDraftLine('finished')]);

  const itemById = useMemo(() => new Map(clientItems.map((it) => [it.id, it])), [clientItems]);

  const computedLines = useMemo(() => {
    return lines.map((line) => {
      const item = itemById.get(line.itemId);
      const qtyNum = parseNum(line.qty);
      const piecesCount = item
        ? toPieces(qtyNum, line.unit, item.perBox, item.perCarton)
        : 0;
      return { line, item, qtyNum, piecesCount };
    });
  }, [lines, itemById]);

  const totalPieces = useMemo(
    () => computedLines.reduce((sum, x) => sum + (x.piecesCount > 0 ? x.piecesCount : 0), 0),
    [computedLines],
  );

  const handleSwitchType = (nextType: VoucherType) => {
    setVoucherType(nextType);
    const defaultSec: SectionKey = nextType === 'loading' ? 'finished' : 'semi';
    setLines([createEmptyDraftLine(defaultSec)]);
    setError('');
  };

  const handleAddLine = () => {
    const sec: SectionKey = voucherType === 'loading' ? 'finished' : 'semi';
    setLines((prev) => [...prev, createEmptyDraftLine(sec)]);
  };

  const handleRemoveLine = (key: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.key !== key) : prev));
  };

  const handleSubmitVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    const valid: VoucherLine[] = computedLines
      .filter((x) => x.item && x.qtyNum > 0 && x.piecesCount > 0)
      .map((x) => ({
        itemId: x.item!.id,
        itemName: x.item!.name,
        section: x.item!.section,
        qtyInput: x.qtyNum,
        unit: x.line.unit,
        piecesCount: x.piecesCount,
      }));

    if (valid.length === 0) {
      setError('أضف صنفاً واحداً على الأقل بكمية أكبر من صفر.');
      return;
    }

    try {
      const created = onCreateVoucher({
        clientId,
        type: voucherType,
        workDate: workDate || getTodayIsoDate(0),
        driverOrSupplier,
        vehicleNumber,
        note,
        lines: valid,
      });
      setPrintVoucher(created);
      setDriverOrSupplier('');
      setVehicleNumber('');
      setNote('');
      setError('');
      setLines([createEmptyDraftLine(voucherType === 'loading' ? 'finished' : 'semi')]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الإذن.');
    }
  };

  const clientVouchers = useMemo(
    () => vouchers.filter((v) => v.clientId === clientId),
    [vouchers, clientId],
  );

  const handleCopyWhatsApp = async (v: WarehouseVoucher) => {
    const header =
      v.type === 'loading'
        ? `إذن تحميل بضاعة رقم (${v.number})`
        : `إذن استلام وارد رقم (${v.number})`;
    const textLines = [
      header,
      `العميل: ${CLIENT_INFO[v.clientId].name}`,
      `التاريخ: ${v.workDate}`,
      v.driverOrSupplier
        ? `${v.type === 'loading' ? 'السائق / المستلم' : 'المورد'}: ${v.driverOrSupplier}`
        : '',
      v.vehicleNumber ? `رقم السيارة: ${v.vehicleNumber}` : '',
      '--- الأصناف ---',
      ...v.lines.map(
        (l, i) =>
          `${i + 1}. ${l.itemName} (${SECTION_LABELS[l.section]}): ${fmt(l.qtyInput)} ${l.unit} = ${fmt(l.piecesCount)} قطعة`,
      ),
      `الإجمالي: ${fmt(v.totalPieces)} قطعة`,
      v.note ? `ملاحظات: ${v.note}` : '',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(textLines.join('\n'));
      setCopiedId(v.id);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      // ignore
    }
  };

  const handlePrintSlip = (v: WarehouseVoucher) => {
    setPrintVoucher(v);
    window.setTimeout(() => window.print(), 80);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="no-print bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SectionIconBox tone="primary" size="md">
              <FileText className="w-5 h-5" />
            </SectionIconBox>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111c17]">
                أذون التحميل والاستلام ({clientName})
              </h2>
              <p className="text-xs sm:text-sm text-[#5c6f65]">
                جهز إذن تحميل أو استلام مجمّع بعدة أصناف مع اسم السائق، وتُخصم أو تُضاف الكميات تلقائياً
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-[#f4f6f5] border border-[#dce4df] rounded-xl p-1 shrink-0">
            <button
              type="button"
              onClick={() => handleSwitchType('loading')}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                voucherType === 'loading' ? 'bg-[#0f5132] text-white' : 'text-[#354c41]'
              }`}
            >
              <DispatchTruckIcon className="w-4 h-4" />
              إذن تحميل
            </button>
            <button
              type="button"
              onClick={() => handleSwitchType('receive')}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                voucherType === 'receive' ? 'bg-[#0f5132] text-white' : 'text-[#354c41]'
              }`}
            >
              <InboundIcon className="w-4 h-4" />
              إذن استلام
            </button>
          </div>
        </div>
      </section>

      {/* Voucher Builder Form */}
      <form
        onSubmit={handleSubmitVoucher}
        className="no-print bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#354c41] mb-1">التاريخ</label>
            <input
              type="date"
              value={workDate}
              onChange={(e) => setWorkDate(e.target.value)}
              className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#354c41] mb-1">
              {voucherType === 'loading' ? 'اسم السائق / المستلم' : 'اسم المورد / المندوب'}
            </label>
            <input
              type="text"
              value={driverOrSupplier}
              onChange={(e) => setDriverOrSupplier(e.target.value)}
              placeholder={voucherType === 'loading' ? 'مثال: أ. محمد' : 'مثال: مصنع البلاستيك'}
              className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#354c41] mb-1">رقم السيارة</label>
            <input
              type="text"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
              placeholder="مثال: س ب ج 1234"
              className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#354c41] mb-1">ملاحظات</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ملاحظة عامة للإذن"
              className="w-full min-h-[44px] px-3 bg-[#f8faf9] border border-[#d6e0db] rounded-xl text-sm"
            />
          </div>
        </div>

        {/* Lines */}
        <div className="space-y-2.5 pt-2 border-t border-[#eef2ef]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#111c17]">أصناف الإذن</h3>
            <button
              type="button"
              onClick={handleAddLine}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#edf6f1] hover:bg-[#dceee3] border border-[#c6dfd1] text-[#0f5132] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              إضافة سطر صنف
            </button>
          </div>

          <div className="space-y-2">
            {computedLines.map(({ line, item, piecesCount }) => {
              const sectionChoices = clientItems.filter((it) => it.section === line.section);
              return (
                <div
                  key={line.key}
                  className="bg-[#f8faf9] border border-[#e2e8e5] rounded-xl p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="md:col-span-3">
                    <select
                      value={line.section}
                      onChange={(e) => {
                        const sec = e.target.value as SectionKey;
                        const firstInSec = clientItems.find((it) => it.section === sec);
                        setLines((prev) =>
                          prev.map((l) =>
                            l.key === line.key
                              ? { ...l, section: sec, itemId: firstInSec?.id || '' }
                              : l,
                          ),
                        );
                      }}
                      className="w-full min-h-[42px] px-2.5 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                    >
                      <option value="finished">{SECTION_LABELS.finished}</option>
                      <option value="semi">{SECTION_LABELS.semi}</option>
                      <option value="supplies">{SECTION_LABELS.supplies}</option>
                      <option value="packaging">{SECTION_LABELS.packaging}</option>
                    </select>
                  </div>

                  <div className="md:col-span-4">
                    <select
                      value={line.itemId}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l) =>
                            l.key === line.key ? { ...l, itemId: e.target.value } : l,
                          ),
                        )
                      }
                      className="w-full min-h-[42px] px-2.5 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                    >
                      {sectionChoices.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name} (رصيد: {fmt(it.balancePieces)} ق)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={line.qty}
                      onChange={(e) => {
                        setError('');
                        setLines((prev) =>
                          prev.map((l) =>
                            l.key === line.key ? { ...l, qty: e.target.value } : l,
                          ),
                        );
                      }}
                      placeholder="الكمية"
                      className="w-full min-h-[42px] px-2.5 bg-white border border-[#d6e0db] rounded-lg text-sm font-extrabold font-mono-num text-center"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <select
                      value={line.unit}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l) =>
                            l.key === line.key ? { ...l, unit: e.target.value as Unit3 } : l,
                          ),
                        )
                      }
                      className="w-full min-h-[42px] px-2 bg-white border border-[#d6e0db] rounded-lg text-xs font-bold"
                    >
                      {UNITS_3.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-1 flex items-center justify-between md:justify-end gap-2">
                    <span className="text-xs font-mono-num font-bold text-[#0f5132] md:hidden">
                      {item ? `${fmt(piecesCount)} ق` : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.key)}
                      disabled={lines.length === 1}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-red-700 disabled:opacity-30 hover:bg-red-50"
                      title="حذف السطر"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#eef2ef]">
          <div className="text-sm font-bold text-[#111c17]">
            إجمالي كمية الإذن:{' '}
            <span className="text-lg font-extrabold font-mono-num text-[#0f5132]">
              {fmt(totalPieces)} قطعة
            </span>
          </div>
          <button
            type="submit"
            className="min-h-[48px] px-6 rounded-xl bg-[#0f5132] hover:bg-[#0c4228] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            {voucherType === 'loading'
              ? 'اعتماد إذن التحميل والخصم'
              : 'اعتماد إذن الاستلام والإضافة'}
          </button>
        </div>
      </form>

      {/* Printable Slip Preview (visible cleanly when printing or previewed) */}
      {printVoucher && (
        <section className="bg-white border-2 border-[#0f5132] rounded-2xl p-5 space-y-4 print-break-inside-avoid">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#e2e8e5]">
            <div>
              <div className="text-xs font-bold text-[#0f5132]">
                {printVoucher.type === 'loading' ? 'إذن تحميل بضاعة' : 'إذن استلام وارد'} ·{' '}
                {printVoucher.number}
              </div>
              <h3 className="text-lg font-extrabold text-[#111c17]">
                عميل: {CLIENT_INFO[printVoucher.clientId].name}
              </h3>
              <p className="text-xs text-[#5c6f65] font-mono-num mt-0.5">
                التاريخ: {printVoucher.workDate}
                {printVoucher.driverOrSupplier ? ` · ${printVoucher.driverOrSupplier}` : ''}
                {printVoucher.vehicleNumber ? ` · سيارة: ${printVoucher.vehicleNumber}` : ''}
              </p>
            </div>

            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyWhatsApp(printVoucher)}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#f4f6f5] border border-[#cfd9d4] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Copy className="w-4 h-4 text-[#0f5132]" />
                {copiedId === printVoucher.id ? 'تم النسخ!' : 'نسخ واتساب'}
              </button>
              <button
                type="button"
                onClick={() => handlePrintSlip(printVoucher)}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#0f5132] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                طباعة
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="bg-[#f8faf9] border-b border-[#e2e8e5] text-xs text-[#5c6f65]">
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">الصنف</th>
                  <th className="py-2 px-3">القسم</th>
                  <th className="py-2 px-3">الكمية المدخلة</th>
                  <th className="py-2 px-3">الإجمالي بالقطعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef]">
                {printVoucher.lines.map((l, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 font-mono-num text-xs">{idx + 1}</td>
                    <td className="py-2 px-3 font-bold">{l.itemName}</td>
                    <td className="py-2 px-3 text-xs text-[#5c6f65]">
                      {SECTION_LABELS[l.section]}
                    </td>
                    <td className="py-2 px-3 font-mono-num">
                      {fmt(l.qtyInput)} {l.unit}
                    </td>
                    <td className="py-2 px-3 font-mono-num font-bold text-[#0f5132]">
                      {fmt(l.piecesCount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#e2e8e5] text-sm font-bold">
            <span>{printVoucher.note || 'تم الاعتماد بنجاح'}</span>
            <span className="font-mono-num text-[#0f5132]">
              الإجمالي الكلي: {fmt(printVoucher.totalPieces)} قطعة
            </span>
          </div>
        </section>
      )}

      {/* Vouchers History */}
      <section className="no-print bg-white border border-[#e2e8e5] rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-base font-extrabold text-[#111c17]">
          سجل الأذون السابقة ({fmt(clientVouchers.length)})
        </h3>

        {clientVouchers.length === 0 ? (
          <p className="text-xs text-[#5c6f65]">
            لم يتم إنشاء أذون تحميل أو استلام لهذا العميل بعد.
          </p>
        ) : (
          <div className="divide-y divide-[#eef2ef]">
            {clientVouchers.map((v) => (
              <div
                key={v.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div>
                  <div className="text-sm font-extrabold text-[#111c17]">
                    {v.type === 'loading' ? 'إذن تحميل' : 'إذن استلام'} ({v.number}) ·{' '}
                    <span className="font-mono-num text-[#0f5132]">
                      {fmt(v.totalPieces)} قطعة
                    </span>
                  </div>
                  <div className="text-xs text-[#5c6f65] font-mono-num mt-0.5">
                    {v.workDate} · {fmt(v.lines.length)} أصناف
                    {v.driverOrSupplier ? ` · ${v.driverOrSupplier}` : ''}
                    {v.vehicleNumber ? ` · سيارة ${v.vehicleNumber}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyWhatsApp(v)}
                    className="min-h-[40px] px-3 rounded-lg bg-[#f4f6f5] border border-[#cfd9d4] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#0f5132]" />
                    {copiedId === v.id ? 'تم النسخ' : 'واتساب'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintSlip(v)}
                    className="min-h-[40px] px-3 rounded-lg bg-[#edf6f1] border border-[#c6dfd1] text-[#0f5132] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    عرض / طباعة
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
