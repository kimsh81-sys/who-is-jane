import type { Show, ShowCast } from '../types';

/**
 * 공연 정보 · 캐스팅 데이터
 * ------------------------------------------------------------------
 * · 회차(날짜/시간)와 캐스팅은 모두 이 파일 하나에서 교체할 수 있습니다.
 * · 캐스팅은 원본 사이트(https://whoisjane.lovable.app/booking)의 실제
 *   출연진 명단을 그대로 옮겼습니다 (2026-12-30 확인).
 * · 회차를 바꾸면 `SHOWS`와 `CAST_BY_SHOW`의 키(id)를 함께 맞춰 주세요.
 *   (Supabase 모드에서는 supabase/migrations/001_init_bookings.sql 의 shows 시드도 수정)
 */

export const PERFORMANCE_INFO = {
  dateRange: '2월 27일 (토) — 3월 1일 (월)',
  scheduleLines: ['27·28일 오후 2시 · 오후 6시', '3월 1일 오후 1시 · 오후 5시 / 1일 2회, 총 6회'],
  venue: '서일대 배양관 예다움홀',
  tagline: '조국의 하늘 아래 살아갈 그 날을 위해.',
  subTagline: '무대에서, 그날의 마음을 만납니다.',
} as const;

export const SHOWS: Show[] = [
  {
    id: 's1',
    order: 1,
    dayLabel: '2월 27일 (토)',
    timeLabel: '오후 2시',
    dateTimeLabel: '2월 27일 (토) 오후 2시',
    startsAt: '2027-02-27T14:00:00+09:00',
  },
  {
    id: 's2',
    order: 2,
    dayLabel: '2월 27일 (토)',
    timeLabel: '오후 6시',
    dateTimeLabel: '2월 27일 (토) 오후 6시',
    startsAt: '2027-02-27T18:00:00+09:00',
  },
  {
    id: 's3',
    order: 3,
    dayLabel: '2월 28일 (일)',
    timeLabel: '오후 2시',
    dateTimeLabel: '2월 28일 (일) 오후 2시',
    startsAt: '2027-02-28T14:00:00+09:00',
  },
  {
    id: 's4',
    order: 4,
    dayLabel: '2월 28일 (일)',
    timeLabel: '오후 6시',
    dateTimeLabel: '2월 28일 (일) 오후 6시',
    startsAt: '2027-02-28T18:00:00+09:00',
  },
  {
    id: 's5',
    order: 5,
    dayLabel: '3월 1일 (월)',
    timeLabel: '오후 1시',
    dateTimeLabel: '3월 1일 (월) 오후 1시',
    startsAt: '2027-03-01T13:00:00+09:00',
  },
  {
    id: 's6',
    order: 6,
    dayLabel: '3월 1일 (월)',
    timeLabel: '오후 5시',
    dateTimeLabel: '3월 1일 (월) 오후 5시',
    startsAt: '2027-03-01T17:00:00+09:00',
  },
];

export const ROLE_ORDER = [
  '안중근',
  '이토',
  '설희',
  '링링',
  '유동하',
  '조도선',
  '우덕순',
  '왕웨이',
  '조마리아',
  '와다',
  '주인게이샤',
] as const;

// ── 실제 캐스팅 (원본 사이트 /booking 기준) ──────────────────────────────────
// ROLE_ORDER 순서: 안중근 · 이토 · 설희 · 링링 · 유동하 · 조도선 · 우덕순 · 왕웨이 · 조마리아 · 와다 · 주인게이샤
const CAST_1 = [
  '손용진',
  '조덕호',
  '임인영',
  '안영애',
  '오규환',
  '이해인',
  '박성진',
  '김성훈',
  '박근영',
  '오명석',
  '신진욱',
];

const CAST_2 = [
  '최승순',
  '김철호',
  '안선화',
  '김채경',
  '이성훈',
  '이해인',
  '박성진',
  '김성훈',
  '이은희',
  '백용수',
  '오수연',
];

const CAST_3 = [
  '김태수',
  '이승도',
  '홍수현',
  '김정',
  '추진호',
  '윤한상',
  '최창순',
  '김승환',
  '이은희',
  '오명석',
  '신진욱',
];

// 4회차: 조도선 이후 라인이 1회차와 다르다 (윤한상·최창순 / 이은희·백용수·오수연)
const CAST_4 = [
  '손용진',
  '조덕호',
  '임인영',
  '안영애',
  '오규환',
  '윤한상',
  '최창순',
  '김승환',
  '이은희',
  '백용수',
  '오수연',
];

// 5회차: 조도선·우덕순·조마리아가 3회차와 다르다
const CAST_5 = [
  '김태수',
  '이승도',
  '홍수현',
  '김정',
  '추진호',
  '이해인',
  '박성진',
  '김성훈',
  '박근영',
  '백용수',
  '오수연',
];

const CAST_6 = [
  '최승순',
  '김철호',
  '안선화',
  '김채경',
  '이성훈',
  '윤한상',
  '최창순',
  '김승환',
  '박근영',
  '오명석',
  '신진욱',
];

const toLeads = (actors: string[]) => ROLE_ORDER.map((role, i) => ({ role, actor: actors[i] }));

const ENSEMBLE = {
  e1: ['김태수', '이승도', '홍수현', '김정', '추진호', '윤한상', '최창순', '김승환', '이은희', '백용수', '오수연'],
  e2: ['손용진', '조덕호', '임인영', '안영애', '오규환', '윤한상', '최창순', '김승환', '박근영', '오명석', '신진욱'],
  e3: ['최승순', '김철호', '안선화', '김채경', '이성훈', '이해인', '박성진', '김성훈', '박근영', '백용수', '오수연'],
  e4: ['최승순', '김철호', '안선화', '김채경', '이성훈', '이해인', '박성진', '김성훈', '박근영', '오명석', '신진욱'],
  e5: ['손용진', '조덕호', '임인영', '안영애', '오규환', '윤한상', '최창순', '김승환', '이은희', '오명석', '신진욱'],
  e6: ['김태수', '이승도', '홍수현', '김정', '추진호', '이해인', '박성진', '김성훈', '이은희', '백용수', '오수연'],
};

export const CAST_BY_SHOW: Record<string, ShowCast> = {
  s1: { leads: toLeads(CAST_1), ensemble: ENSEMBLE.e1 },
  s2: { leads: toLeads(CAST_2), ensemble: ENSEMBLE.e2 },
  s3: { leads: toLeads(CAST_3), ensemble: ENSEMBLE.e3 },
  s4: { leads: toLeads(CAST_4), ensemble: ENSEMBLE.e4 },
  s5: { leads: toLeads(CAST_5), ensemble: ENSEMBLE.e5 },
  s6: { leads: toLeads(CAST_6), ensemble: ENSEMBLE.e6 },
};

/** 회차 선택 버튼에 표시할 주요 배우 요약 (안중근·이토·설희·링링·유동하·조도선·우덕순) */
export function showSummaryCast(showId: string): string {
  const cast = CAST_BY_SHOW[showId];
  if (!cast) return '';
  return cast.leads
    .slice(0, 7)
    .map((m) => m.actor)
    .join(' · ');
}

export function getShow(showId: string): Show | undefined {
  return SHOWS.find((s) => s.id === showId);
}

export function getShowLabel(showId: string): string {
  return getShow(showId)?.dateTimeLabel ?? showId;
}

/** 선택한 회차 id 배열을 회차 순서대로 정렬해 라벨 배열로 반환 */
export function showLabelsFor(showIds: string[]): string[] {
  return SHOWS.filter((s) => showIds.includes(s.id)).map((s) => s.dateTimeLabel);
}
