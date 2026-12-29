import { SHOWS } from '../data/shows';
import type { CreateBookingInput } from '../types';

/** 예약번호 알파벳 — 헷갈리는 0·O·1·I 는 제외 */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_PREFIX = 'WJ-';
export const CODE_CORE_LENGTH = 6;

export type BookingField =
  | 'shows'
  | 'name'
  | 'phone'
  | 'email'
  | 'partySize'
  | 'consent'
  | 'cheerGuest'
  | 'cheerMessage'
  | 'form';

export type FieldErrors = Partial<Record<BookingField, string>>;

export interface ValidationResult {
  valid: boolean;
  errors: FieldErrors;
}

// ── 연락처 ────────────────────────────────────────────────────────────────

/** 숫자만 남기고, +82 국가번호를 국내 형식(0…)으로 바꿉니다. */
export function normalizePhone(phone: string): string {
  let digits = (phone ?? '').replace(/[^0-9]/g, '');
  if (digits.startsWith('82') && (digits.length === 12 || digits.length === 11)) {
    digits = '0' + digits.slice(2);
  }
  return digits;
}

export function isValidPhone(phone: string): boolean {
  const d = normalizePhone(phone);
  if (!/^0\d{8,10}$/.test(d)) return false;
  // 휴대전화 010은 항상 11자리 (010-XXXX-XXXX)
  if (d.startsWith('010')) return d.length === 11;
  return true;
}

/**
 * 연락처를 보기 좋게 통일합니다: 숫자만 뽑아
 * 11자리 → 3-4-4, 10자리(02) → 2-4-4 / 그 외 3-3-4, 9자리(02) → 2-3-4.
 * 어느 형식에도 해당하지 않으면 원문을 그대로 돌려줍니다.
 */
export function formatKoreanPhone(phone: string): string {
  const raw = phone ?? '';
  const d = normalizePhone(raw);
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) {
    if (d.startsWith('02')) return `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6)}`;
    return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  }
  if (d.length === 9 && d.startsWith('02')) return `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}`;
  return raw.trim();
}

/** 기존 호출부 호환용 별칭 */
export function formatPhone(phone: string): string {
  return formatKoreanPhone(phone);
}

// ── 이메일 ────────────────────────────────────────────────────────────────

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((email ?? '').trim());
}

// ── 예약번호 ───────────────────────────────────────────────────────────────

function defaultRandom(): number {
  const g = globalThis.crypto;
  if (g && typeof g.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    g.getRandomValues(arr);
    return arr[0] / 4294967296;
  }
  return Math.random();
}

/** 'WJ-XXXXXX' 형식의 예약번호를 발급합니다. isTaken 이 true 면 다시 뽑습니다. */
export function generateBookingCode(
  isTaken?: (code: string) => boolean,
  random: () => number = defaultRandom,
): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    let core = '';
    for (let i = 0; i < CODE_CORE_LENGTH; i++) {
      const idx = Math.min(CODE_ALPHABET.length - 1, Math.floor(random() * CODE_ALPHABET.length));
      core += CODE_ALPHABET[idx];
    }
    const code = `${CODE_PREFIX}${core}`;
    if (!isTaken || !isTaken(code)) return code;
  }
  // 극히 드문 충돌 시 시간 기반 보정 (알파벳 문자만 사용)
  let core = '';
  let seed = Date.now();
  for (let i = 0; i < CODE_CORE_LENGTH; i++) {
    core += CODE_ALPHABET[seed % CODE_ALPHABET.length];
    seed = Math.floor(seed / CODE_ALPHABET.length) + 7;
  }
  return `${CODE_PREFIX}${core}`;
}

/** 입력값에서 6자리 코드 본문만 추출 ('wj-8f3k2a', '8F3K2A', 'WJ8F3K2A' 모두 → '8F3K2A') */
export function extractCodeCore(input: string): string {
  const raw = (input ?? '').trim().toUpperCase();
  const cleaned = raw.replace(/[^A-Z0-9]/g, '');
  if (/^WJ[-\s]/.test(raw) || (cleaned.length === 8 && cleaned.startsWith('WJ'))) {
    return cleaned.slice(2);
  }
  return cleaned;
}

export function isValidCodeCore(core: string): boolean {
  return new RegExp(`^[A-Z0-9]{${CODE_CORE_LENGTH}}$`).test(core);
}

/** 'wj-8f3k2a' → 'WJ-8F3K2A' (형식이 맞지 않으면 정리된 대문자 문자열 그대로) */
export function normalizeCode(input: string): string {
  const core = extractCodeCore(input);
  return isValidCodeCore(core) ? `${CODE_PREFIX}${core}` : (input ?? '').trim().toUpperCase();
}

// ── 예매 입력 검증 ─────────────────────────────────────────────────────────

export interface NormalizedBookingInput {
  name: string;
  phone: string;
  email: string;
  partySize: number;
  showIds: string[];
  cheerGuest: string | null;
  cheerMessage: string | null;
  consent: boolean;
}

export function validateBookingInput(input: Partial<CreateBookingInput>): ValidationResult {
  const errors: FieldErrors = {};

  const name = (input.name ?? '').trim();
  if (!name) errors.name = '이름을 입력해 주세요.';
  else if (name.length > 30) errors.name = '이름은 30자 이내로 입력해 주세요.';

  const phoneRaw = (input.phone ?? '').trim();
  if (!phoneRaw) errors.phone = '연락처를 입력해 주세요.';
  else if (!isValidPhone(phoneRaw)) errors.phone = '연락처를 정확히 입력해 주세요. (예: 010-1234-5678 또는 01012345678)';

  const email = (input.email ?? '').trim();
  if (!email) errors.email = '메일 주소를 입력해 주세요.';
  else if (!isValidEmail(email)) errors.email = '메일 주소 형식을 확인해 주세요.';

  const partySize = Number(input.partySize);
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 4) {
    errors.partySize = '인원은 1명부터 4명까지 선택할 수 있습니다.';
  }

  const showIds = Array.isArray(input.showIds) ? input.showIds : [];
  const validIds = new Set(SHOWS.map((s) => s.id));
  const uniqueIds = Array.from(new Set(showIds));
  if (uniqueIds.length === 0) {
    errors.shows = '희망 회차를 한 개 이상 선택해 주세요.';
  } else if (uniqueIds.some((id) => !validIds.has(id))) {
    errors.shows = '존재하지 않는 회차가 포함되어 있습니다.';
  } else if (uniqueIds.length !== showIds.length) {
    errors.shows = '같은 회차가 중복 선택되었습니다.';
  }

  const cheerGuest = (input.cheerGuest ?? '').trim();
  if (cheerGuest.length > 40) errors.cheerGuest = '응원하는 지인은 40자 이내로 입력해 주세요.';

  const cheerMessage = (input.cheerMessage ?? '').trim();
  if (cheerMessage.length > 300) errors.cheerMessage = '응원 메시지는 300자 이내로 입력해 주세요.';

  if (input.consent !== true) {
    errors.consent = '개인정보 수집·이용에 동의해 주세요.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/** 검증을 통과한 입력을 저장용 형태로 정리합니다. (검증 실패 시 호출하지 마세요) */
export function normalizeBookingInput(input: CreateBookingInput): NormalizedBookingInput {
  return {
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: input.email.trim().toLowerCase(),
    partySize: Number(input.partySize),
    showIds: SHOWS.filter((s) => input.showIds.includes(s.id)).map((s) => s.id),
    cheerGuest: (input.cheerGuest ?? '').trim() || null,
    cheerMessage: (input.cheerMessage ?? '').trim() || null,
    consent: true,
  };
}

// ── 조회·취소 입력 검증 ─────────────────────────────────────────────────────

export interface LookupInputErrors {
  codeOrName?: string;
  code?: string;
  name?: string;
  phone?: string;
}

export function validateLookupQuery(query: {
  code?: string;
  name?: string;
  phone?: string;
}): { valid: boolean; errors: LookupInputErrors } {
  const errors: LookupInputErrors = {};
  const codeRaw = (query.code ?? '').trim();
  const nameRaw = (query.name ?? '').trim();
  const phoneRaw = (query.phone ?? '').trim();

  if (!codeRaw && !nameRaw) {
    errors.codeOrName = '예약번호 또는 이름을 입력해 주세요.';
  } else if (codeRaw) {
    const core = extractCodeCore(codeRaw);
    if (!isValidCodeCore(core)) {
      errors.code = '예약번호는 WJ-XXXXXX 형식입니다. (예: WJ-8F3K2A)';
    }
  }

  if (!phoneRaw) errors.phone = '연락처를 입력해 주세요.';
  else if (!isValidPhone(phoneRaw)) errors.phone = '연락처를 정확히 입력해 주세요. (예: 010-1234-5678 또는 01012345678)';

  return { valid: Object.keys(errors).length === 0, errors };
}

/** 이름 비교용 정규화 (앞뒤·중간 공백 제거) */
export function normalizeName(name: string): string {
  return (name ?? '').replace(/\s+/g, '').trim();
}
