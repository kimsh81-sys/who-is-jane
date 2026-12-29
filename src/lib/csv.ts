import { formatKoreanPhone } from './booking';
import { BOOKING_STATUS_LABEL, type Booking } from '../types';

/** CSV 한 칸 이스케이프: 쉼표·따옴표·줄바꿈 처리 + 수식 인젝션(=,+,-,@) 방어 */
export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** ISO 시각을 한국 시간(KST) 'YYYY-MM-DD HH:mm' 로 표기 */
export function formatDateTimeKst(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    let hour = get('hour');
    if (hour === '24') hour = '00';
    return `${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')}`;
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export const CSV_HEADERS = [
  '예약번호',
  '상태',
  '이름',
  '연락처',
  '메일 주소',
  '인원',
  '희망 회차',
  '응원하는 지인',
  '응원 메시지',
  '접수일시',
  '취소일시',
] as const;

export function bookingsToCsv(bookings: Booking[], showLabel: (showId: string) => string): string {
  const lines: string[] = [CSV_HEADERS.map(csvEscape).join(',')];
  for (const b of bookings) {
    const shows = b.showIds.map(showLabel).join(' / ');
    const row = [
      b.code,
      BOOKING_STATUS_LABEL[b.status] ?? b.status,
      b.name,
      formatKoreanPhone(b.phone),
      b.email,
      b.partySize,
      shows,
      b.cheerGuest ?? '',
      b.cheerMessage ?? '',
      formatDateTimeKst(b.createdAt),
      formatDateTimeKst(b.cancelledAt),
    ];
    lines.push(row.map(csvEscape).join(','));
  }
  // 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM 포함
  return '\ufeff' + lines.join('\r\n') + '\r\n';
}

export function csvFileName(now: Date = new Date()): string {
  const text = formatDateTimeKst(now.toISOString());
  const stamp = text ? `${text.slice(0, 10).replace(/-/g, '')}-${text.slice(11, 16).replace(':', '')}` : 'export';
  return `who-is-jane-bookings-${stamp}.csv`;
}

/** 브라우저에서 CSV 파일로 내려받기 */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
