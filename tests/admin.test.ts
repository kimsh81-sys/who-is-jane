import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ADMIN_FILTER,
  computeStats,
  filterBookings,
  sortByCreatedDesc,
} from '../src/lib/admin';
import { CSV_HEADERS, bookingsToCsv, csvEscape, csvFileName, formatDateTimeKst } from '../src/lib/csv';
import { getShowLabel } from '../src/data/shows';
import type { Booking, BookingStatus } from '../src/types';

function makeBooking(overrides: Partial<Booking> & { id: string }): Booking {
  return {
    id: overrides.id,
    code: overrides.code ?? 'WJ-8F3K2A',
    name: overrides.name ?? '홍길동',
    phone: overrides.phone ?? '010-1234-5678',
    email: overrides.email ?? 'hong@example.com',
    partySize: overrides.partySize ?? 1,
    cheerGuest: overrides.cheerGuest ?? null,
    cheerMessage: overrides.cheerMessage ?? null,
    showIds: overrides.showIds ?? ['s1'],
    status: overrides.status ?? 'pending',
    consent: true,
    createdAt: overrides.createdAt ?? '2027-02-10T05:00:00.000Z',
    updatedAt: overrides.updatedAt ?? overrides.createdAt ?? '2027-02-10T05:00:00.000Z',
    cancelledAt: overrides.cancelledAt ?? null,
    isSample: overrides.isSample,
  };
}

const bookings: Booking[] = [
  makeBooking({
    id: 'b1',
    code: 'WJ-7K2M4P',
    name: '홍길동',
    phone: '010-1234-5678',
    email: 'hong@example.com',
    partySize: 2,
    showIds: ['s1', 's3'],
    cheerGuest: '김하늘',
    cheerMessage: '함께 가요',
    status: 'pending',
    createdAt: '2027-02-10T10:00:00.000Z',
  }),
  makeBooking({
    id: 'b2',
    code: 'WJ-9H3N6Q',
    name: '김철수',
    phone: '010-2345-6789',
    email: 'kim@example.com',
    partySize: 1,
    showIds: ['s2'],
    status: 'pending',
    createdAt: '2027-02-11T10:00:00.000Z',
  }),
  makeBooking({
    id: 'b3',
    code: 'WJ-4T8R2W',
    name: '이영희',
    phone: '010-3456-7890',
    email: 'lee@example.com',
    partySize: 4,
    showIds: ['s4'],
    status: 'confirmed',
    createdAt: '2027-02-09T10:00:00.000Z',
  }),
  makeBooking({
    id: 'b4',
    code: 'WJ-6B2X9C',
    name: '박민수',
    phone: '010-4567-8901',
    email: 'park@example.com',
    partySize: 2,
    showIds: ['s5', 's6'],
    status: 'confirmed',
    createdAt: '2027-02-08T10:00:00.000Z',
  }),
  makeBooking({
    id: 'b5',
    code: 'WJ-3D7F5G',
    name: '최지우',
    phone: '010-5678-9012',
    email: 'choi@example.com',
    partySize: 3,
    showIds: ['s3'],
    status: 'cancelled',
    createdAt: '2027-02-07T10:00:00.000Z',
    cancelledAt: '2027-02-07T12:00:00.000Z',
  }),
];

describe('computeStats — 요약 집계', () => {
  it('총 예매·총 인원(취소 제외)·상태별 건수를 계산한다', () => {
    const stats = computeStats(bookings);
    expect(stats.totalBookings).toBe(5);
    // 취소(b5, 3명)를 제외한 2 + 1 + 4 + 2 = 9명
    expect(stats.totalPeople).toBe(9);
    expect(stats.pending).toBe(2);
    expect(stats.confirmed).toBe(2);
    expect(stats.cancelled).toBe(1);
  });

  it('빈 목록은 모두 0', () => {
    expect(computeStats([])).toEqual({
      totalBookings: 0,
      totalPeople: 0,
      pending: 0,
      confirmed: 0,
      cancelled: 0,
    });
  });

  it('상태별 합이 총 예매와 같다', () => {
    const stats = computeStats(bookings);
    expect(stats.pending + stats.confirmed + stats.cancelled).toBe(stats.totalBookings);
  });
});

describe('filterBookings — 회차·상태·검색 필터', () => {
  it('필터가 없으면 전체를 돌려준다', () => {
    expect(filterBookings(bookings, DEFAULT_ADMIN_FILTER)).toHaveLength(5);
  });

  it('회차별로 거른다', () => {
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, showId: 's3' }).map((b) => b.id)).toEqual(['b1', 'b5']);
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, showId: 's2' }).map((b) => b.id)).toEqual(['b2']);
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, showId: 's6' }).map((b) => b.id)).toEqual(['b4']);
  });

  it('상태별로 거른다', () => {
    for (const status of ['pending', 'confirmed', 'cancelled'] as BookingStatus[]) {
      const result = filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, status });
      expect(result.every((b) => b.status === status)).toBe(true);
    }
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, status: 'pending' })).toHaveLength(2);
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, status: 'confirmed' })).toHaveLength(2);
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, status: 'cancelled' })).toHaveLength(1);
  });

  it('이름으로 검색한다', () => {
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, query: '영희' }).map((b) => b.id)).toEqual(['b3']);
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, query: '홍길동' }).map((b) => b.id)).toEqual(['b1']);
  });

  it('연락처는 숫자만으로도 검색한다', () => {
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, query: '010-2345-6789' }).map((b) => b.id)).toEqual(['b2']);
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, query: '34567890' }).map((b) => b.id)).toEqual(['b3']);
  });

  it('예약번호·메일로도 검색한다', () => {
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, query: 'wj-4t8r2w' }).map((b) => b.id)).toEqual(['b3']);
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, query: '4T8R' }).map((b) => b.id)).toEqual(['b3']);
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, query: 'park@' }).map((b) => b.id)).toEqual(['b4']);
  });

  it('회차 + 상태 + 검색을 함께 적용한다', () => {
    const result = filterBookings(bookings, { showId: 's3', status: 'pending', query: '홍' });
    expect(result.map((b) => b.id)).toEqual(['b1']);
    expect(filterBookings(bookings, { showId: 's3', status: 'confirmed', query: '홍' })).toHaveLength(0);
  });

  it('일치하는 예약이 없으면 빈 배열', () => {
    expect(filterBookings(bookings, { ...DEFAULT_ADMIN_FILTER, query: '없는사람' })).toEqual([]);
  });

  it('최신 접수순 정렬', () => {
    expect(sortByCreatedDesc(bookings).map((b) => b.id)).toEqual(['b2', 'b1', 'b3', 'b4', 'b5']);
  });
});

describe('csvEscape — CSV 이스케이프', () => {
  it('일반 문자열은 그대로', () => {
    expect(csvEscape('홍길동')).toBe('홍길동');
    expect(csvEscape(3)).toBe('3');
  });

  it('null·undefined는 빈 칸', () => {
    expect(csvEscape(null)).toBe('');
    expect(csvEscape(undefined)).toBe('');
  });

  it('쉼표·따옴표·줄바꿈이 있으면 따옴표로 감싸고 따옴표를 두 번 쓴다', () => {
    expect(csvEscape('서울, 마포')).toBe('"서울, 마포"');
    expect(csvEscape('그는 "최고"라고 했다')).toBe('"그는 ""최고""라고 했다"');
    expect(csvEscape('첫 줄\n둘째 줄')).toBe('"첫 줄\n둘째 줄"');
    expect(csvEscape('캐리지\r리턴')).toBe('"캐리지\r리턴"');
  });

  it('수식 인젝션 위험 문자(=, +, -, @)로 시작하면 작은따옴표를 붙인다', () => {
    expect(csvEscape('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(csvEscape('+861012345678')).toBe("'+861012345678");
    expect(csvEscape('-1+1')).toBe("'-1+1");
    expect(csvEscape('@cmd')).toBe("'@cmd");
    // 쉼표가 함께 있으면 수식 방어 + 따옴표 감싸기
    expect(csvEscape('=HYPERLINK("x, y")')).toBe('"\'=HYPERLINK(""x, y"")"');
  });
});

describe('bookingsToCsv — CSV 생성', () => {
  const tricky = makeBooking({
    id: 'tricky',
    code: 'WJ-2A3B4C',
    name: '김,쉼표',
    phone: '010-1234-5678',
    email: 'tricky@example.com',
    partySize: 2,
    showIds: ['s1', 's6'],
    cheerGuest: '지인"이름"',
    cheerMessage: '첫 줄\n둘째 줄, "인용"',
    status: 'confirmed',
    createdAt: '2027-02-10T05:05:00.000Z',
    cancelledAt: null,
  });

  const csv = bookingsToCsv([tricky, bookings[4]], getShowLabel);
  const lines = csv.replace(/^\ufeff/, '').split('\r\n');

  it('UTF-8 BOM으로 시작하고 헤더가 있다', () => {
    expect(csv.startsWith('\ufeff')).toBe(true);
    expect(lines[0]).toBe(CSV_HEADERS.join(','));
    expect(lines[0]).toContain('예약번호');
    expect(lines[0]).toContain('응원 메시지');
  });

  it('예약 2건이면 헤더 + 2줄', () => {
    // 마지막 줄은 빈 문자열(끝 개행)
    expect(lines.filter((l) => l.length > 0)).toHaveLength(3);
  });

  it('값을 이스케이프하고 회차는 라벨로, 날짜는 KST로 표기한다', () => {
    expect(csv).toContain('WJ-2A3B4C,확정,"김,쉼표",010-1234-5678,tricky@example.com,2,2월 27일 (토) 오후 2시 / 3월 1일 (월) 오후 5시');
    expect(csv).toContain('"지인""이름"""');
    expect(csv).toContain('"첫 줄\n둘째 줄, ""인용"""');
    expect(csv).toContain('2027-02-10 14:05'); // UTC 05:05 → KST 14:05
  });

  it('취소된 예약은 상태가 취소이고 취소일이 들어간다', () => {
    expect(csv).toContain('WJ-3D7F5G,취소,최지우,010-5678-9012,choi@example.com,3,2월 28일 (일) 오후 2시');
    expect(csv).toContain('2027-02-07 21:00'); // cancelledAt UTC 12:00 → KST 21:00
  });

  it('빈 목록이어도 헤더만 담는다', () => {
    const empty = bookingsToCsv([], getShowLabel).replace(/^\ufeff/, '').trimEnd();
    expect(empty).toBe(CSV_HEADERS.join(','));
  });
});

describe('날짜·파일명', () => {
  it('formatDateTimeKst는 한국 시간 YYYY-MM-DD HH:mm', () => {
    expect(formatDateTimeKst('2027-02-27T14:00:00+09:00')).toBe('2027-02-27 14:00');
    expect(formatDateTimeKst('2027-02-27T15:00:00.000Z')).toBe('2027-02-28 00:00');
    expect(formatDateTimeKst(null)).toBe('');
    expect(formatDateTimeKst('not-a-date')).toBe('');
  });

  it('csvFileName은 한국 시간 기준 파일명', () => {
    expect(csvFileName(new Date('2027-01-01T00:30:00.000Z'))).toBe('who-is-jane-bookings-20270101-0930.csv');
  });
});
