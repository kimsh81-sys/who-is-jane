import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BOOKINGS_STORAGE_KEY,
  BookingNotFoundError,
  BookingStoreError,
  BookingValidationError,
  LocalBookingStore,
  SupabaseBookingStore,
  createMemoryStorage,
} from '../src/lib/store';
import { computeStats } from '../src/lib/admin';
import type { CreateBookingInput } from '../src/types';

function makeClock(startIso = '2027-02-10T05:00:00.000Z') {
  let t = new Date(startIso).getTime();
  return {
    now: () => new Date(t),
    advance: (ms: number) => {
      t += ms;
    },
  };
}

const baseInput: CreateBookingInput = {
  name: '홍길동',
  phone: '010-1234-5678',
  email: 'Hong@Example.com',
  partySize: 2,
  showIds: ['s1', 's3'],
  cheerGuest: '김하늘',
  cheerMessage: '꼭 함께 가요!',
  consent: true,
};

function makeStore() {
  const storage = createMemoryStorage();
  const clock = makeClock();
  const store = new LocalBookingStore(storage, clock.now);
  return { storage, clock, store };
}

describe('LocalBookingStore — 예매 생성', () => {
  it('예약번호를 발급하고 예약 접수(pending) 상태로 저장한다', async () => {
    const { store, storage, clock } = makeStore();
    const booking = await store.createBooking(baseInput);

    expect(booking.code).toMatch(/^WJ-[A-HJ-NP-Z2-9]{6}$/);
    expect(booking.status).toBe('pending');
    expect(booking.consent).toBe(true);
    expect(booking.name).toBe('홍길동');
    expect(booking.email).toBe('hong@example.com');
    expect(booking.showIds).toEqual(['s1', 's3']);
    expect(booking.cheerGuest).toBe('김하늘');
    expect(booking.createdAt).toBe(clock.now().toISOString());
    expect(booking.updatedAt).toBe(booking.createdAt);
    expect(booking.cancelledAt).toBeNull();

    // localStorage(주입한 storage)에 실제로 기록된다
    const raw = storage.getItem(BOOKINGS_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string)).toHaveLength(1);
  });

  it('입력이 잘못되면 필드 에러와 함께 거부한다', async () => {
    const { store } = makeStore();
    await expect(
      store.createBooking({ ...baseInput, showIds: [], consent: false, phone: '12' }),
    ).rejects.toMatchObject({
      name: 'BookingValidationError',
      errors: {
        shows: expect.any(String),
        consent: expect.any(String),
        phone: expect.any(String),
      },
    });
    await expect(store.listBookings()).resolves.toHaveLength(0);
  });

  it('예약번호는 기존 예약과 겹치지 않는다', async () => {
    const { store } = makeStore();
    const codes = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const booking = await store.createBooking({ ...baseInput, name: `예매자${i}` });
      codes.add(booking.code);
    }
    expect(codes.size).toBe(40);
    expect(await store.listBookings()).toHaveLength(40);
  });

  it('목록은 최신순으로 정렬된다', async () => {
    const { store, clock } = makeStore();
    const first = await store.createBooking({ ...baseInput, name: '첫째' });
    clock.advance(60_000);
    const second = await store.createBooking({ ...baseInput, name: '둘째' });

    const list = await store.listBookings();
    expect(list.map((b) => b.id)).toEqual([second.id, first.id]);
  });

  it('같은 storage를 쓰는 새 store 인스턴스에서도 예약이 보인다', async () => {
    const { store, storage } = makeStore();
    const booking = await store.createBooking(baseInput);
    const reopened = new LocalBookingStore(storage);
    const list = await reopened.listBookings();
    expect(list).toHaveLength(1);
    expect(list[0].code).toBe(booking.code);
  });
});

describe('LocalBookingStore — 예약 조회', () => {
  it('예약번호 + 연락처로 조회한다 (하이픈·소문자·접두사 생략 허용)', async () => {
    const { store } = makeStore();
    const booking = await store.createBooking(baseInput);
    const core = booking.code.replace('WJ-', '');

    expect(await store.lookupBookings({ code: booking.code, phone: '010-1234-5678' })).toHaveLength(1);
    expect(await store.lookupBookings({ code: booking.code.toLowerCase(), phone: '01012345678' })).toHaveLength(1);
    expect(await store.lookupBookings({ code: core, phone: '01012345678' })).toHaveLength(1);
    expect(await store.lookupBookings({ code: `wj-${core}`, phone: '+82 10-1234-5678' })).toHaveLength(1);
  });

  it('연락처가 다르면 찾지 않는다', async () => {
    const { store } = makeStore();
    const booking = await store.createBooking(baseInput);
    expect(await store.lookupBookings({ code: booking.code, phone: '010-9999-9999' })).toHaveLength(0);
  });

  it('예약번호를 모르면 이름 + 연락처로 조회한다', async () => {
    const { store } = makeStore();
    await store.createBooking(baseInput);
    await store.createBooking({ ...baseInput, name: '김철수', phone: '010-2345-6789' });

    const found = await store.lookupBookings({ name: '홍길동', phone: '010-1234-5678' });
    expect(found).toHaveLength(1);
    expect(found[0].name).toBe('홍길동');
    // 이름은 공백을 무시하고 비교한다
    expect(await store.lookupBookings({ name: ' 홍 길동 ', phone: '01012345678' })).toHaveLength(1);
    // 이름이 같아도 연락처가 다르면 다른 사람이다
    expect(await store.lookupBookings({ name: '홍길동', phone: '010-2345-6789' })).toHaveLength(0);
  });

  it('예약번호와 이름을 함께 보내면 예약번호를 우선한다', async () => {
    const { store } = makeStore();
    const booking = await store.createBooking(baseInput);
    const found = await store.lookupBookings({ code: booking.code, name: '다른이름', phone: '010-1234-5678' });
    expect(found).toHaveLength(1);
    expect(found[0].code).toBe(booking.code);
  });
});

describe('LocalBookingStore — 예약 취소', () => {
  it('조회한 예약을 취소하면 상태가 cancelled로 바뀌고 취소일이 기록된다', async () => {
    const { store, clock } = makeStore();
    const booking = await store.createBooking(baseInput);
    clock.advance(3_600_000);

    const cancelled = await store.cancelBooking({ code: booking.code, phone: '010-1234-5678' });
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledAt).toBe(clock.now().toISOString());
    expect(cancelled.updatedAt).toBe(clock.now().toISOString());

    const found = await store.lookupBookings({ code: booking.code, phone: '010-1234-5678' });
    expect(found[0].status).toBe('cancelled');
  });

  it('bookingId로도 취소할 수 있다 (이름 조회 결과 카드에서 취소할 때)', async () => {
    const { store } = makeStore();
    const booking = await store.createBooking(baseInput);
    const cancelled = await store.cancelBooking({ bookingId: booking.id, phone: '010-1234-5678' });
    expect(cancelled.id).toBe(booking.id);
    expect(cancelled.status).toBe('cancelled');
  });

  it('이미 취소된 예약은 다시 취소해도 취소일이 바뀌지 않는다', async () => {
    const { store, clock } = makeStore();
    const booking = await store.createBooking(baseInput);
    const first = await store.cancelBooking({ code: booking.code, phone: '010-1234-5678' });
    clock.advance(10_000);
    const second = await store.cancelBooking({ code: booking.code, phone: '010-1234-5678' });
    expect(second.status).toBe('cancelled');
    expect(second.cancelledAt).toBe(first.cancelledAt);
  });

  it('연락처가 다르거나 없는 예약이면 취소를 거부한다', async () => {
    const { store } = makeStore();
    const booking = await store.createBooking(baseInput);
    await expect(store.cancelBooking({ code: booking.code, phone: '010-0000-0000' })).rejects.toBeInstanceOf(
      BookingNotFoundError,
    );
    await expect(store.cancelBooking({ code: 'WJ-ZZZZZZ', phone: '010-1234-5678' })).rejects.toBeInstanceOf(
      BookingNotFoundError,
    );
    // 예약번호가 맞아도 다른 사람의 bookingId + 내 연락처 조합은 거부
    const other = await store.createBooking({ ...baseInput, name: '김철수', phone: '010-2345-6789' });
    await expect(
      store.cancelBooking({ bookingId: other.id, phone: '010-1234-5678' }),
    ).rejects.toBeInstanceOf(BookingNotFoundError);
  });

  it('취소해도 다른 예약은 그대로다', async () => {
    const { store } = makeStore();
    const a = await store.createBooking(baseInput);
    const b = await store.createBooking({ ...baseInput, name: '김철수', phone: '010-2345-6789' });
    await store.cancelBooking({ code: a.code, phone: '010-1234-5678' });
    const list = await store.listBookings();
    expect(list.find((x) => x.id === b.id)?.status).toBe('pending');
  });
});

describe('LocalBookingStore — 관리자 상태 변경', () => {
  it('예약 접수 → 확정 → 취소 → 복구 순으로 바뀐다', async () => {
    const { store, clock } = makeStore();
    const booking = await store.createBooking(baseInput);

    clock.advance(1_000);
    const confirmed = await store.updateBookingStatus(booking.id, 'confirmed');
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.cancelledAt).toBeNull();

    clock.advance(1_000);
    const cancelled = await store.updateBookingStatus(booking.id, 'cancelled');
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledAt).toBe(clock.now().toISOString());

    clock.advance(1_000);
    const restored = await store.updateBookingStatus(booking.id, 'pending');
    expect(restored.status).toBe('pending');
    expect(restored.cancelledAt).toBeNull();
    expect(restored.updatedAt).toBe(clock.now().toISOString());
  });

  it('없는 예약을 바꾸려 하면 에러', async () => {
    const { store } = makeStore();
    await expect(store.updateBookingStatus('no-such-id', 'confirmed')).rejects.toBeInstanceOf(BookingNotFoundError);
  });

  it('관리자가 확정 예약을 취소하면 저장소에 cancelled로 남고 요약 집계도 바뀐다', async () => {
    const { store, storage, clock } = makeStore();
    const booking = await store.createBooking(baseInput);
    await store.updateBookingStatus(booking.id, 'confirmed');

    clock.advance(5_000);
    const cancelled = await store.updateBookingStatus(booking.id, 'cancelled');
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledAt).toBe(clock.now().toISOString());

    // 같은 storage를 새 인스턴스로 다시 연 뒤에도 취소 상태가 유지된다
    const reopened = new LocalBookingStore(storage, clock.now);
    const list = await reopened.listBookings();
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('cancelled');

    const stats = computeStats(list);
    expect(stats.pending).toBe(0);
    expect(stats.confirmed).toBe(0);
    expect(stats.cancelled).toBe(1);
    expect(stats.totalPeople).toBe(0);
  });

  it('관리자 취소는 다른 예약을 건드리지 않는다', async () => {
    const { store } = makeStore();
    const a = await store.createBooking(baseInput);
    const b = await store.createBooking({ ...baseInput, name: '김철수', phone: '010-2345-6789' });
    await store.updateBookingStatus(a.id, 'cancelled');
    const list = await store.listBookings();
    expect(list.find((x) => x.id === a.id)?.status).toBe('cancelled');
    expect(list.find((x) => x.id === b.id)?.status).toBe('pending');
  });
});

describe('SupabaseBookingStore — 관리자 상태 변경', () => {
  function makeSupabaseMock(row: Record<string, unknown>, error: { message: string } | null = null) {
    const calls: Array<Record<string, unknown>> = [];
    const builder: Record<string, unknown> = {};
    builder.update = (payload: Record<string, unknown>) => {
      calls.push({ op: 'update', payload });
      return builder;
    };
    builder.eq = (column: string, value: string) => {
      calls.push({ op: 'eq', column, value });
      return builder;
    };
    builder.select = (columns: string) => {
      calls.push({ op: 'select', columns });
      return builder;
    };
    builder.single = async () => {
      calls.push({ op: 'single' });
      return { data: error ? null : row, error };
    };
    const client = {
      from: (table: string) => {
        calls.push({ op: 'from', table });
        return builder;
      },
    } as unknown as SupabaseClient;
    return { client, calls };
  }

  it('관리자 취소는 bookings 테이블의 status를 cancelled로 업데이트한다', async () => {
    const { client, calls } = makeSupabaseMock({
      id: 'b1',
      code: 'WJ-8F3K2A',
      name: '홍길동',
      phone: '01012345678',
      email: 'hong@example.com',
      party_size: 2,
      show_ids: ['s1'],
      status: 'cancelled',
      created_at: '2027-02-10T05:00:00.000Z',
      updated_at: '2027-02-10T06:00:00.000Z',
      cancelled_at: '2027-02-10T06:00:00.000Z',
    });
    const store = new SupabaseBookingStore(client);

    const updated = await store.updateBookingStatus('b1', 'cancelled');
    expect(updated.status).toBe('cancelled');
    expect(updated.cancelledAt).toBe('2027-02-10T06:00:00.000Z');
    expect(calls).toContainEqual({ op: 'from', table: 'bookings' });
    expect(calls).toContainEqual({ op: 'update', payload: { status: 'cancelled' } });
    expect(calls).toContainEqual({ op: 'eq', column: 'id', value: 'b1' });
    expect(calls).toContainEqual({ op: 'single' });
  });

  it('업데이트 권한이 없으면 상태 변경 에러를 던진다 (RLS 차단 등)', async () => {
    const { client } = makeSupabaseMock({}, { message: 'new row violates row-level security policy' });
    const store = new SupabaseBookingStore(client);
    await expect(store.updateBookingStatus('b1', 'cancelled')).rejects.toBeInstanceOf(BookingStoreError);
    await expect(store.updateBookingStatus('b1', 'cancelled')).rejects.toThrow('상태를 변경하지 못했습니다.');
  });
});

describe('LocalBookingStore — 샘플 데이터', () => {
  it('샘플 예약 5건을 넣고, 두 번 불러도 중복되지 않는다', async () => {
    const { store } = makeStore();
    const once = await store.seedSampleBookings();
    expect(once).toHaveLength(5);
    expect(once.every((b) => b.isSample)).toBe(true);
    expect(new Set(once.map((b) => b.status))).toEqual(new Set(['pending', 'confirmed', 'cancelled']));

    const twice = await store.seedSampleBookings();
    expect(twice).toHaveLength(5);
    expect(await store.listBookings()).toHaveLength(5);
  });

  it('샘플 데이터 삭제는 실제 예약을 건드리지 않는다', async () => {
    const { store } = makeStore();
    const real = await store.createBooking(baseInput);
    await store.seedSampleBookings();
    expect(await store.listBookings()).toHaveLength(6);

    await store.clearSampleBookings();
    const remaining = await store.listBookings();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(real.id);
  });
});

describe('BookingValidationError', () => {
  it('필드 에러를 보존한다', () => {
    const err = new BookingValidationError({ name: '이름을 입력해 주세요.' });
    expect(err.errors.name).toBe('이름을 입력해 주세요.');
    expect(err.message).toBe('입력값을 확인해 주세요.');
  });
});
