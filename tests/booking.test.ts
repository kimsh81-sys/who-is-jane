import { describe, expect, it } from 'vitest';
import {
  CODE_ALPHABET,
  extractCodeCore,
  formatKoreanPhone,
  formatPhone,
  generateBookingCode,
  isValidEmail,
  isValidPhone,
  normalizeBookingInput,
  normalizeCode,
  normalizePhone,
  validateBookingInput,
  validateLookupQuery,
} from '../src/lib/booking';
import type { CreateBookingInput } from '../src/types';

const validInput: CreateBookingInput = {
  name: '홍길동',
  phone: '010-1234-5678',
  email: 'Hong@Example.com',
  partySize: 2,
  showIds: ['s1', 's3'],
  cheerGuest: '김하늘',
  cheerMessage: '응원합니다!',
  consent: true,
};

describe('예약번호 발급', () => {
  it('WJ- + 6자리 형식으로 발급된다', () => {
    for (let i = 0; i < 30; i++) {
      const code = generateBookingCode();
      expect(code).toMatch(/^WJ-[A-HJ-NP-Z2-9]{6}$/);
      const core = code.slice(3);
      for (const ch of core) expect(CODE_ALPHABET).toContain(ch);
    }
  });

  it('200개를 발급해도 중복이 없다', () => {
    const codes = new Set(Array.from({ length: 200 }, () => generateBookingCode()));
    expect(codes.size).toBe(200);
  });

  it('이미 사용 중인 번호(isTaken)는 건너뛰고 다시 뽑는다', () => {
    const first = generateBookingCode(undefined, () => 0); // WJ-AAAAAA
    expect(first).toBe('WJ-AAAAAA');
    const second = generateBookingCode((code) => code === 'WJ-AAAAAA', () => 0.99);
    expect(second).not.toBe('WJ-AAAAAA');
    expect(second).toMatch(/^WJ-[A-HJ-NP-Z2-9]{6}$/);
  });

  it('100번 모두 충돌해도 형식에 맞는 번호를 돌려준다', () => {
    const code = generateBookingCode(() => true);
    expect(code).toMatch(/^WJ-[A-HJ-NP-Z2-9]{6}$/);
  });

  it('입력값 정규화: 소문자·구분자·접두사 유무를 모두 처리한다', () => {
    expect(extractCodeCore('wj-8f3k2a')).toBe('8F3K2A');
    expect(extractCodeCore(' 8F3K2A ')).toBe('8F3K2A');
    expect(extractCodeCore('WJ8F3K2A')).toBe('8F3K2A');
    expect(extractCodeCore('WJ 8F3K2A')).toBe('8F3K2A');
    expect(extractCodeCore('WJAB23')).toBe('WJAB23'); // 접두사 구분자가 없으면 6자리 본문으로 간주

    expect(normalizeCode('wj-8f3k2a')).toBe('WJ-8F3K2A');
    expect(normalizeCode('8f3k2a')).toBe('WJ-8F3K2A');
    expect(normalizeCode('WJ8F3K2A')).toBe('WJ-8F3K2A');
    expect(normalizeCode('abc')).toBe('ABC');
  });
});

describe('연락처 정규화·검증', () => {
  it('하이픈·공백·국가번호를 정리한다', () => {
    expect(normalizePhone('010-1234-5678')).toBe('01012345678');
    expect(normalizePhone('010 1234 5678')).toBe('01012345678');
    expect(normalizePhone('+82 10-1234-5678')).toBe('01012345678');
    expect(normalizePhone('821012345678')).toBe('01012345678');
  });

  it('국내 전화번호 형식만 통과시킨다', () => {
    expect(isValidPhone('010-1234-5678')).toBe(true);
    expect(isValidPhone('01012345678')).toBe(true);
    expect(isValidPhone('02-123-4567')).toBe(true);
    expect(isValidPhone('12345')).toBe(false);
    expect(isValidPhone('010-1234-567')).toBe(false); // 10자리
    expect(isValidPhone('안녕하세요')).toBe(false);
  });

  it('보기 좋게 하이픈을 넣는다', () => {
    expect(formatPhone('01012345678')).toBe('010-1234-5678');
    expect(formatPhone('0212345678')).toBe('02-1234-5678');
    expect(formatPhone('021234567')).toBe('02-123-4567');
    expect(formatPhone('010-2345-6789')).toBe('010-2345-6789');
  });
});

describe('formatKoreanPhone — 관리자 목록·CSV 공용 연락처 포맷터', () => {
  it('11자리 숫자는 3-4-4로 표시한다', () => {
    expect(formatKoreanPhone('01000000000')).toBe('010-0000-0000');
    expect(formatKoreanPhone('010-1234-5678')).toBe('010-1234-5678');
    expect(formatKoreanPhone('010 1234 5678')).toBe('010-1234-5678');
    expect(formatKoreanPhone('+82 10-1234-5678')).toBe('010-1234-5678');
  });

  it('10자리는 02일 때 2-4-4, 그 외 3-3-4로 표시한다', () => {
    expect(formatKoreanPhone('0100000000')).toBe('010-000-0000');
    expect(formatKoreanPhone('0212345678')).toBe('02-1234-5678');
    expect(formatKoreanPhone('0311234567')).toBe('031-123-4567');
  });

  it('형식에 해당하지 않으면 원문을 그대로 둔다', () => {
    expect(formatKoreanPhone('12345')).toBe('12345');
    expect(formatKoreanPhone('abc')).toBe('abc');
    expect(formatKoreanPhone('')).toBe('');
  });
});

describe('연락처 하이픈·공백 유무 관계없이 검증 통과', () => {
  it('하이픈·공백·국가번호 없이 입력해도 예매·조회 검증을 통과한다', () => {
    for (const phone of ['010-1234-5678', '01012345678', '010 1234 5678', '+82 10-1234-5678']) {
      expect(validateBookingInput({ ...validInput, phone }).valid).toBe(true);
      expect(validateLookupQuery({ code: 'WJ-8F3K2A', phone }).valid).toBe(true);
      expect(validateLookupQuery({ name: '홍길동', phone }).valid).toBe(true);
    }
  });
});

describe('이메일 검증', () => {
  it('형식을 확인한다', () => {
    expect(isValidEmail('name@example.com')).toBe(true);
    expect(isValidEmail(' a.b+tag@sub.example.co.kr ')).toBe(true);
    expect(isValidEmail('name@example')).toBe(false);
    expect(isValidEmail('name@.com')).toBe(false);
    expect(isValidEmail('@example.com')).toBe(false);
    expect(isValidEmail('name example.com')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });
});

describe('예매 입력 검증', () => {
  it('정상 입력은 통과한다', () => {
    const result = validateBookingInput(validInput);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('필수값이 없으면 필드별 에러를 반환한다', () => {
    const result = validateBookingInput({});
    expect(result.valid).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual(
      ['consent', 'email', 'name', 'partySize', 'phone', 'shows'].sort(),
    );
  });

  it('이름은 공백만 있으면 안 되고 30자까지 허용한다', () => {
    expect(validateBookingInput({ ...validInput, name: '   ' }).errors.name).toBeTruthy();
    expect(validateBookingInput({ ...validInput, name: '가'.repeat(30) }).valid).toBe(true);
    expect(validateBookingInput({ ...validInput, name: '가'.repeat(31) }).errors.name).toBeTruthy();
  });

  it('연락처 형식이 틀리면 에러', () => {
    expect(validateBookingInput({ ...validInput, phone: '1234' }).errors.phone).toBeTruthy();
    expect(validateBookingInput({ ...validInput, phone: '010-1234-5678' }).errors.phone).toBeUndefined();
  });

  it('메일 주소 형식이 틀리면 에러', () => {
    expect(validateBookingInput({ ...validInput, email: 'not-an-email' }).errors.email).toBeTruthy();
    expect(validateBookingInput({ ...validInput, email: '' }).errors.email).toBeTruthy();
  });

  it('인원은 1~4명 정수만 허용한다', () => {
    for (const ok of [1, 2, 3, 4]) {
      expect(validateBookingInput({ ...validInput, partySize: ok }).valid).toBe(true);
    }
    for (const bad of [0, 5, -1, 1.5, NaN]) {
      expect(validateBookingInput({ ...validInput, partySize: bad }).errors.partySize).toBeTruthy();
    }
  });

  it('희망 회차는 1개 이상, 존재하는 회차만, 중복 없이', () => {
    expect(validateBookingInput({ ...validInput, showIds: [] }).errors.shows).toBeTruthy();
    expect(validateBookingInput({ ...validInput, showIds: ['s9'] }).errors.shows).toBeTruthy();
    expect(validateBookingInput({ ...validInput, showIds: ['s1', 's1'] }).errors.shows).toBeTruthy();
    expect(validateBookingInput({ ...validInput, showIds: ['s1', 's2', 's3', 's4', 's5', 's6'] }).valid).toBe(true);
  });

  it('응원 문구 길이를 제한한다', () => {
    expect(validateBookingInput({ ...validInput, cheerGuest: '가'.repeat(40) }).valid).toBe(true);
    expect(validateBookingInput({ ...validInput, cheerGuest: '가'.repeat(41) }).errors.cheerGuest).toBeTruthy();
    expect(validateBookingInput({ ...validInput, cheerMessage: '가'.repeat(300) }).valid).toBe(true);
    expect(validateBookingInput({ ...validInput, cheerMessage: '가'.repeat(301) }).errors.cheerMessage).toBeTruthy();
  });

  it('개인정보 동의가 없으면 진행할 수 없다', () => {
    const result = validateBookingInput({ ...validInput, consent: false });
    expect(result.valid).toBe(false);
    expect(result.errors.consent).toBeTruthy();
  });

  it('저장용 입력으로 정리한다 (회차 순서 정렬·메일 소문자·빈 응원 null)', () => {
    const normalized = normalizeBookingInput({
      ...validInput,
      name: '  홍길동 ',
      email: ' Hong@Example.COM ',
      showIds: ['s5', 's1', 's3'],
      cheerGuest: '   ',
      cheerMessage: '',
    });
    expect(normalized.name).toBe('홍길동');
    expect(normalized.email).toBe('hong@example.com');
    expect(normalized.showIds).toEqual(['s1', 's3', 's5']);
    expect(normalized.cheerGuest).toBeNull();
    expect(normalized.cheerMessage).toBeNull();
    expect(normalized.consent).toBe(true);
  });
});

describe('조회·취소 입력 검증', () => {
  it('예약번호 + 연락처', () => {
    expect(validateLookupQuery({ code: 'WJ-8F3K2A', phone: '010-1234-5678' }).valid).toBe(true);
    expect(validateLookupQuery({ code: '8F3K2A', phone: '010-1234-5678' }).valid).toBe(true);
  });

  it('이름 + 연락처', () => {
    expect(validateLookupQuery({ name: '홍길동', phone: '010-1234-5678' }).valid).toBe(true);
  });

  it('예약번호와 이름 둘 다 없으면 에러', () => {
    const result = validateLookupQuery({ phone: '010-1234-5678' });
    expect(result.valid).toBe(false);
    expect(result.errors.codeOrName).toBeTruthy();
  });

  it('예약번호 형식과 연락처를 검사한다', () => {
    expect(validateLookupQuery({ code: 'ABC', phone: '010-1234-5678' }).errors.code).toBeTruthy();
    expect(validateLookupQuery({ name: '홍길동', phone: '123' }).errors.phone).toBeTruthy();
    expect(validateLookupQuery({ name: '홍길동', phone: '' }).errors.phone).toBeTruthy();
  });
});
