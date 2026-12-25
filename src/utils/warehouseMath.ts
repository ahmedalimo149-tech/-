import type { Unit3 } from '../types/warehouse';

export const UNITS_3: Unit3[] = ['قطعة', 'علبة', 'كرتونة'];

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_ZERO = 0x06f0;

export function parseNum(rawValue: string | number | null | undefined): number {
  const normalized = String(rawValue ?? '')
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - ARABIC_INDIC_ZERO))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - EXTENDED_ARABIC_ZERO))
    .replace(/,/g, '')
    .trim();
  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) ? value : 0;
}

export function fmt(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  const rounded = Math.round(Math.abs(safe) * 100) / 100;
  const fixed =
    Math.abs(rounded - Math.round(rounded)) < 1e-9
      ? String(Math.round(rounded))
      : rounded.toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${sign}${formattedInt}.${decPart}` : `${sign}${formattedInt}`;
}

export function toPieces(
  value: string | number,
  unit: Unit3 | string,
  perBox: number,
  perCarton: number,
): number {
  const qty = parseNum(value);
  if (unit === 'علبة') return qty * Math.max(1, perBox || 1);
  if (unit === 'كرتونة') return qty * Math.max(1, perCarton || 1);
  return qty;
}

export function fromPieces(
  pieces: number,
  unit: Unit3,
  perBox: number,
  perCarton: number,
): number {
  if (unit === 'علبة') return pieces / Math.max(1, perBox || 1);
  if (unit === 'كرتونة') return pieces / Math.max(1, perCarton || 1);
  return pieces;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
) {
  const quote = (val: string | number) => {
    const s = String(val ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = [headers.map(quote).join(','), ...rows.map((r) => r.map(quote).join(','))].join(
    '\r\n',
  );
  const blob = new Blob(['\uFEFF' + body], { type: 'text/csv;charset=utf-8;' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(href);
}

export function getTodayIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
