export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: '입금 대기',
  confirmed: '확정',
  cancelled: '취소',
};

export interface Show {
  id: string;
  /** 1..6, 표시 순서 */
  order: number;
  /** 예: '2월 27일 (토)' */
  dayLabel: string;
  /** 예: '오후 2시' */
  timeLabel: string;
  /** 예: '2월 27일 (토) 오후 2시' */
  dateTimeLabel: string;
  /** ISO 8601 (+09:00) */
  startsAt: string;
}

export interface CastMember {
  role: string;
  actor: string;
}

export interface ShowCast {
  leads: CastMember[];
  ensemble: string[];
}

export interface Booking {
  id: string;
  /** 예: 'WJ-8F3K2A' (WJ- + 6자리) */
  code: string;
  name: string;
  phone: string;
  email: string;
  partySize: number;
  cheerGuest: string | null;
  cheerMessage: string | null;
  showIds: string[];
  status: BookingStatus;
  consent: boolean;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  /** 로컬 데모용 샘플 예약 여부 */
  isSample?: boolean;
}

export interface CreateBookingInput {
  name: string;
  phone: string;
  email: string;
  partySize: number;
  showIds: string[];
  cheerGuest?: string;
  cheerMessage?: string;
  consent: boolean;
}

export interface BookingLookupQuery {
  code?: string;
  name?: string;
  phone: string;
}

export interface BookingCancelQuery extends BookingLookupQuery {
  bookingId?: string;
}
