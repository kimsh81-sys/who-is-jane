import { normalizePhone } from './booking';
import type { Booking, BookingStatus } from '../types';

export interface AdminFilter {
  showId: string; // 'all' | show id
  status: BookingStatus | 'all';
  query: string;
}

export const DEFAULT_ADMIN_FILTER: AdminFilter = { showId: 'all', status: 'all', query: '' };

/** 관리자 예약 취소 전 실수 방지 확인 문구 */
export const CANCEL_CONFIRM_MESSAGE = '이 예약을 취소할까요?';

/** 확인 대화상자에서 확인을 눌렀을 때만 true를 돌려준다 */
export function shouldProceedCancel(confirmFn: (message: string) => boolean): boolean {
  return confirmFn(CANCEL_CONFIRM_MESSAGE);
}

export interface AdminStats {
  /** 전체 예약 건수(취소 포함) */
  totalBookings: number;
  /** 취소되지 않은 예약의 총 인원 */
  totalPeople: number;
  pending: number;
  confirmed: number;
  cancelled: number;
}

export function computeStats(bookings: Booking[]): AdminStats {
  let pending = 0;
  let confirmed = 0;
  let cancelled = 0;
  let totalPeople = 0;

  for (const b of bookings) {
    if (b.status === 'pending') pending += 1;
    else if (b.status === 'confirmed') confirmed += 1;
    else cancelled += 1;

    if (b.status !== 'cancelled') totalPeople += b.partySize;
  }

  return {
    totalBookings: bookings.length,
    totalPeople,
    pending,
    confirmed,
    cancelled,
  };
}

export interface ShowStatRow {
  showId: string;
  /** 해당 회차를 선택한 예약 건수 (취소 포함, 여러 회차 선택 시 각 회차에 모두 집계) */
  bookings: number;
  /** 취소되지 않은 예약의 총 인원 */
  people: number;
  pending: number;
  confirmed: number;
  cancelled: number;
}

/** 회차별 누적 현황 — 주어진 회차 순서 그대로 행을 돌려준다 */
export function computeShowStats(bookings: Booking[], showIds: string[]): ShowStatRow[] {
  const rows = new Map<string, ShowStatRow>();
  for (const showId of showIds) {
    if (!rows.has(showId)) {
      rows.set(showId, { showId, bookings: 0, people: 0, pending: 0, confirmed: 0, cancelled: 0 });
    }
  }

  for (const b of bookings) {
    for (const showId of new Set(b.showIds ?? [])) {
      const row = rows.get(showId);
      if (!row) continue;
      row.bookings += 1;
      if (b.status === 'cancelled') {
        row.cancelled += 1;
      } else {
        row.people += b.partySize;
        if (b.status === 'pending') row.pending += 1;
        else row.confirmed += 1;
      }
    }
  }

  return showIds.map((id) => rows.get(id) as ShowStatRow);
}

export function filterBookings(bookings: Booking[], filter: AdminFilter): Booking[] {
  const q = filter.query.trim().toLowerCase();
  const qDigits = q.replace(/[^0-9]/g, '');
  const qCode = q.replace(/[^a-z0-9]/g, '').toUpperCase();

  return bookings.filter((b) => {
    if (filter.showId !== 'all' && !b.showIds.includes(filter.showId)) return false;
    if (filter.status !== 'all' && b.status !== filter.status) return false;
    if (!q) return true;

    const nameMatch = b.name.toLowerCase().includes(q);
    const emailMatch = b.email.toLowerCase().includes(q);
    const codeMatch = qCode.length >= 2 && b.code.replace(/[^A-Za-z0-9]/g, '').toUpperCase().includes(qCode);
    const phoneMatch = qDigits.length >= 2 && normalizePhone(b.phone).includes(qDigits);
    const guestMatch = (b.cheerGuest ?? '').toLowerCase().includes(q);

    return nameMatch || emailMatch || codeMatch || phoneMatch || guestMatch;
  });
}

export function sortByCreatedDesc(bookings: Booking[]): Booking[] {
  return [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
