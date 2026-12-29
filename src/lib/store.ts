import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './adminAuth';
import {
  extractCodeCore,
  generateBookingCode,
  isValidCodeCore,
  normalizeBookingInput,
  normalizeName,
  normalizePhone,
  validateBookingInput,
  type FieldErrors,
} from './booking';
import type {
  Booking,
  BookingCancelQuery,
  BookingLookupQuery,
  BookingStatus,
  CreateBookingInput,
} from '../types';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

function defaultStorage(): StorageLike {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* 프라이빗 모드 등 */
  }
  return createMemoryStorage();
}

export const BOOKINGS_STORAGE_KEY = 'who-is-jane.bookings.v1';

export class BookingValidationError extends Error {
  errors: FieldErrors;
  constructor(errors: FieldErrors) {
    super('입력값을 확인해 주세요.');
    this.name = 'BookingValidationError';
    this.errors = errors;
  }
}

export class BookingNotFoundError extends Error {
  constructor(message = '일치하는 예약을 찾지 못했습니다.') {
    super(message);
    this.name = 'BookingNotFoundError';
  }
}

export class BookingStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BookingStoreError';
  }
}

export interface BookingStore {
  readonly mode: 'local' | 'supabase';
  createBooking(input: CreateBookingInput): Promise<Booking>;
  lookupBookings(query: BookingLookupQuery): Promise<Booking[]>;
  cancelBooking(query: BookingCancelQuery): Promise<Booking>;
  listBookings(): Promise<Booking[]>;
  updateBookingStatus(id: string, status: BookingStatus): Promise<Booking>;
  /** 로컬 데모 모드 전용 */
  seedSampleBookings?(): Promise<Booking[]>;
  clearSampleBookings?(): Promise<void>;
}

function newId(): string {
  const g = globalThis.crypto;
  if (g && typeof g.randomUUID === 'function') return g.randomUUID();
  return `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

// ── 로컬(localStorage) 저장소 ───────────────────────────────────────────────

export interface SampleSeed {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string;
  partySize: number;
  showIds: string[];
  cheerGuest: string | null;
  cheerMessage: string | null;
  status: BookingStatus;
  hoursAgo: number;
  cancelledHoursAgo?: number;
}

const SAMPLE_SEEDS: SampleSeed[] = [
  {
    id: 'sample-1',
    code: 'WJ-7K2M4P',
    name: '홍길동',
    phone: '010-1234-5678',
    email: 'hong@example.com',
    partySize: 2,
    showIds: ['s1', 's3'],
    cheerGuest: '김하늘',
    cheerMessage: '꼭 함께 가요! 무대 위에서 빛나길 응원합니다.',
    status: 'pending',
    hoursAgo: 2,
  },
  {
    id: 'sample-2',
    code: 'WJ-9H3N6Q',
    name: '김철수',
    phone: '010-2345-6789',
    email: 'kim@example.com',
    partySize: 1,
    showIds: ['s2'],
    cheerGuest: null,
    cheerMessage: null,
    status: 'pending',
    hoursAgo: 7,
  },
  {
    id: 'sample-3',
    code: 'WJ-4T8R2W',
    name: '이영희',
    phone: '010-3456-7890',
    email: 'lee@example.com',
    partySize: 4,
    showIds: ['s4'],
    cheerGuest: '박서준',
    cheerMessage: '오랜만에 가족 모두 함께 갑니다.',
    status: 'confirmed',
    hoursAgo: 26,
  },
  {
    id: 'sample-4',
    code: 'WJ-6B2X9C',
    name: '박민수',
    phone: '010-4567-8901',
    email: 'park@example.com',
    partySize: 2,
    showIds: ['s5', 's6'],
    cheerGuest: '채수아',
    cheerMessage: '마지막 회차까지 응원할게요!',
    status: 'confirmed',
    hoursAgo: 50,
  },
  {
    id: 'sample-5',
    code: 'WJ-3D7F5G',
    name: '최지우',
    phone: '010-5678-9012',
    email: 'choi@example.com',
    partySize: 1,
    showIds: ['s3'],
    cheerGuest: null,
    cheerMessage: null,
    status: 'cancelled',
    hoursAgo: 72,
    cancelledHoursAgo: 60,
  },
];

export class LocalBookingStore implements BookingStore {
  readonly mode = 'local' as const;

  constructor(
    private readonly storage: StorageLike = defaultStorage(),
    private readonly now: () => Date = () => new Date(),
  ) {}

  private readAll(): Booking[] {
    try {
      const raw = this.storage.getItem(BOOKINGS_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Booking[]) : [];
    } catch {
      return [];
    }
  }

  private writeAll(list: Booking[]): void {
    this.storage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(list));
  }

  async createBooking(input: CreateBookingInput): Promise<Booking> {
    const { valid, errors } = validateBookingInput(input);
    if (!valid) throw new BookingValidationError(errors);

    const normalized = normalizeBookingInput(input);
    const all = this.readAll();
    const taken = new Set(all.map((b) => b.code));
    const code = generateBookingCode((c) => taken.has(c));
    const nowIso = this.now().toISOString();

    const booking: Booking = {
      id: newId(),
      code,
      name: normalized.name,
      phone: normalized.phone,
      email: normalized.email,
      partySize: normalized.partySize,
      cheerGuest: normalized.cheerGuest,
      cheerMessage: normalized.cheerMessage,
      showIds: normalized.showIds,
      status: 'pending',
      consent: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      cancelledAt: null,
    };

    all.push(booking);
    this.writeAll(all);
    return booking;
  }

  private matchesQuery(booking: Booking, query: BookingLookupQuery): boolean {
    if (normalizePhone(booking.phone) !== normalizePhone(query.phone)) return false;

    const codeRaw = (query.code ?? '').trim();
    if (codeRaw) {
      const core = extractCodeCore(codeRaw);
      return isValidCodeCore(core) && extractCodeCore(booking.code) === core;
    }

    const nameRaw = normalizeName(query.name ?? '');
    if (nameRaw) return normalizeName(booking.name) === nameRaw;

    return false;
  }

  async lookupBookings(query: BookingLookupQuery): Promise<Booking[]> {
    return this.readAll()
      .filter((b) => this.matchesQuery(b, query))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async cancelBooking(query: BookingCancelQuery): Promise<Booking> {
    const all = this.readAll();
    const phone = normalizePhone(query.phone);
    const idx = all.findIndex((b) => {
      if (normalizePhone(b.phone) !== phone) return false;
      if (query.bookingId) return b.id === query.bookingId;
      return this.matchesQuery(b, query);
    });
    if (idx === -1) throw new BookingNotFoundError();

    const current = all[idx];
    if (current.status === 'cancelled') return current;

    const nowIso = this.now().toISOString();
    const cancelled: Booking = {
      ...current,
      status: 'cancelled',
      cancelledAt: nowIso,
      updatedAt: nowIso,
    };
    all[idx] = cancelled;
    this.writeAll(all);
    return cancelled;
  }

  async listBookings(): Promise<Booking[]> {
    return this.readAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateBookingStatus(id: string, status: BookingStatus): Promise<Booking> {
    const all = this.readAll();
    const idx = all.findIndex((b) => b.id === id);
    if (idx === -1) throw new BookingNotFoundError('예약을 찾을 수 없습니다.');

    const prev = all[idx];
    const nowIso = this.now().toISOString();
    const next: Booking = {
      ...prev,
      status,
      cancelledAt: status === 'cancelled' ? (prev.cancelledAt ?? nowIso) : null,
      updatedAt: nowIso,
    };
    all[idx] = next;
    this.writeAll(all);
    return next;
  }

  async seedSampleBookings(): Promise<Booking[]> {
    const all = this.readAll();
    const existing = new Set(all.map((b) => b.id));
    const base = this.now().getTime();
    let added = false;

    for (const seed of SAMPLE_SEEDS) {
      if (existing.has(seed.id)) continue;
      const created = new Date(base - seed.hoursAgo * 3600 * 1000).toISOString();
      const cancelled = seed.cancelledHoursAgo
        ? new Date(base - seed.cancelledHoursAgo * 3600 * 1000).toISOString()
        : null;
      all.push({
        id: seed.id,
        code: seed.code,
        name: seed.name,
        phone: seed.phone,
        email: seed.email,
        partySize: seed.partySize,
        cheerGuest: seed.cheerGuest,
        cheerMessage: seed.cheerMessage,
        showIds: seed.showIds,
        status: seed.status,
        consent: true,
        createdAt: created,
        updatedAt: cancelled ?? created,
        cancelledAt: cancelled,
        isSample: true,
      });
      added = true;
    }

    if (added) this.writeAll(all);
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async clearSampleBookings(): Promise<void> {
    this.writeAll(this.readAll().filter((b) => !b.isSample));
  }
}

// ── Supabase 저장소 ─────────────────────────────────────────────────────────

function mapRpcError(message: string): string {
  const dictionary: Array<[string, string]> = [
    ['CONSENT_REQUIRED', '개인정보 수집·이용에 동의해 주세요.'],
    ['INVALID_NAME', '이름을 확인해 주세요.'],
    ['INVALID_PHONE', '연락처를 정확히 입력해 주세요. (예: 010-1234-5678)'],
    ['INVALID_EMAIL', '메일 주소 형식을 확인해 주세요.'],
    ['INVALID_PARTY_SIZE', '인원은 1명부터 4명까지 선택할 수 있습니다.'],
    ['SHOW_REQUIRED', '희망 회차를 한 개 이상 선택해 주세요.'],
    ['INVALID_SHOW', '존재하지 않는 회차가 포함되어 있습니다.'],
    ['DUPLICATE_SHOW', '같은 회차가 중복 선택되었습니다.'],
    ['CHEER_GUEST_TOO_LONG', '응원하는 지인은 40자 이내로 입력해 주세요.'],
    ['CHEER_MESSAGE_TOO_LONG', '응원 메시지는 300자 이내로 입력해 주세요.'],
    ['INVALID_CODE', '예약번호는 WJ-XXXXXX 형식입니다. (예: WJ-8F3K2A)'],
    ['PHONE_REQUIRED', '연락처를 입력해 주세요.'],
    ['CODE_OR_NAME_REQUIRED', '예약번호 또는 이름을 입력해 주세요.'],
  ];
  for (const [code, text] of dictionary) {
    if (message.includes(code)) return text;
  }
  return '저장 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

interface RawBookingRow {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string;
  party_size?: number;
  partySize?: number;
  cheer_guest?: string | null;
  cheerGuest?: string | null;
  cheer_message?: string | null;
  cheerMessage?: string | null;
  show_ids?: string[];
  showIds?: string[];
  status: BookingStatus;
  consent?: boolean;
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  updatedAt?: string;
  cancelled_at?: string | null;
  cancelledAt?: string | null;
  booking_sessions?: Array<{ show_id: string }>;
}

export class SupabaseBookingStore implements BookingStore {
  readonly mode = 'supabase' as const;

  constructor(private readonly client: SupabaseClient) {}

  private mapRow(row: RawBookingRow): Booking {
    const sessionIds = (row.booking_sessions ?? []).map((s) => s.show_id).filter(Boolean);
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      phone: row.phone,
      email: row.email,
      partySize: row.party_size ?? row.partySize ?? 1,
      cheerGuest: row.cheer_guest ?? row.cheerGuest ?? null,
      cheerMessage: row.cheer_message ?? row.cheerMessage ?? null,
      showIds: row.show_ids ?? row.showIds ?? sessionIds,
      status: row.status,
      consent: row.consent ?? true,
      createdAt: row.created_at ?? row.createdAt ?? '',
      updatedAt: row.updated_at ?? row.updatedAt ?? row.created_at ?? row.createdAt ?? '',
      cancelledAt: row.cancelled_at ?? row.cancelledAt ?? null,
    };
  }

  async createBooking(input: CreateBookingInput): Promise<Booking> {
    const { valid, errors } = validateBookingInput(input);
    if (!valid) throw new BookingValidationError(errors);

    const n = normalizeBookingInput(input);
    const { data, error } = await this.client.rpc('create_booking', {
      p_name: n.name,
      p_phone: n.phone,
      p_email: n.email,
      p_party_size: n.partySize,
      p_show_ids: n.showIds,
      p_cheer_guest: n.cheerGuest,
      p_cheer_message: n.cheerMessage,
      p_consent: true,
    });
    if (error) throw new BookingStoreError(mapRpcError(error.message));
    return this.mapRow(data as RawBookingRow);
  }

  async lookupBookings(query: BookingLookupQuery): Promise<Booking[]> {
    const { data, error } = await this.client.rpc('lookup_booking_for_cancel', {
      p_code: (query.code ?? '').trim() || null,
      p_name: (query.name ?? '').trim() || null,
      p_phone: query.phone,
    });
    if (error) throw new BookingStoreError(mapRpcError(error.message));
    const rows = Array.isArray(data) ? (data as RawBookingRow[]) : data ? [data as RawBookingRow] : [];
    return rows.map((r) => this.mapRow(r));
  }

  async cancelBooking(query: BookingCancelQuery): Promise<Booking> {
    const { data, error } = await this.client.rpc('cancel_booking', {
      p_booking_id: query.bookingId ?? null,
      p_code: (query.code ?? '').trim() || null,
      p_name: (query.name ?? '').trim() || null,
      p_phone: query.phone,
    });
    if (error) {
      if (error.message.includes('BOOKING_NOT_FOUND')) throw new BookingNotFoundError();
      throw new BookingStoreError(mapRpcError(error.message));
    }
    if (!data) throw new BookingNotFoundError();
    return this.mapRow(data as RawBookingRow);
  }

  async listBookings(): Promise<Booking[]> {
    const { data, error } = await this.client
      .from('bookings')
      .select('*, booking_sessions(show_id)')
      .order('created_at', { ascending: false });
    if (error) throw new BookingStoreError('예약 목록을 불러오지 못했습니다.');
    return ((data ?? []) as RawBookingRow[]).map((r) => this.mapRow(r));
  }

  async updateBookingStatus(id: string, status: BookingStatus): Promise<Booking> {
    const { data, error } = await this.client
      .from('bookings')
      .update({ status })
      .eq('id', id)
      .select('*, booking_sessions(show_id)')
      .single();
    if (error) throw new BookingStoreError('상태를 변경하지 못했습니다.');
    return this.mapRow(data as RawBookingRow);
  }
}

// ── 저장소 선택 ─────────────────────────────────────────────────────────────

let cachedStore: BookingStore | null = null;

/** Supabase 환경 변수가 있으면 Supabase, 없으면 localStorage 로컬 저장소 */
export function getStore(): BookingStore {
  if (cachedStore) return cachedStore;
  const client = getSupabaseClient();
  cachedStore = client ? new SupabaseBookingStore(client) : new LocalBookingStore();
  return cachedStore;
}

export function resetStoreForTests(): void {
  cachedStore = null;
}
