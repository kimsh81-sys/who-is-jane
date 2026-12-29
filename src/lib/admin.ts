import { normalizePhone } from './booking';
import type { Booking, BookingStatus } from '../types';

export interface AdminFilter {
  showId: string; // 'all' | show id
  status: BookingStatus | 'all';
  query: string;
}

export const DEFAULT_ADMIN_FILTER: AdminFilter = { showId: 'all', status: 'all', query: '' };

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
