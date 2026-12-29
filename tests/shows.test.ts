import { describe, expect, it } from 'vitest';
import { CAST_BY_SHOW, PERFORMANCE_INFO, ROLE_ORDER, SHOWS, showSummaryCast } from '../src/data/shows';
import { isBankConfigured, siteConfig } from '../src/config/site';

/**
 * 원본 사이트(https://whoisjane.lovable.app/booking)에서 추출한
 * 캐스팅 · 공연 정보 · 입금 계좌가 그대로 유지되는지 확인합니다.
 */
const EXPECTED = {
  s1: {
    leads: ['손용진', '조덕호', '임인영', '안영애', '오규환', '이해인', '박성진', '김성훈', '박근영', '오명석', '신진욱'],
    ensemble: ['김태수', '이승도', '홍수현', '김정', '추진호', '윤한상', '최창순', '김승환', '이은희', '백용수', '오수연'],
    summary: '손용진 · 조덕호 · 임인영 · 안영애 · 오규환 · 이해인 · 박성진 · 김성훈 · 박근영 · 오명석 · 신진욱',
  },
  s2: {
    leads: ['최승순', '김철호', '안선화', '김채경', '이성훈', '이해인', '박성진', '김성훈', '이은희', '백용수', '오수연'],
    ensemble: ['손용진', '조덕호', '임인영', '안영애', '오규환', '윤한상', '최창순', '김승환', '박근영', '오명석', '신진욱'],
    summary: '최승순 · 김철호 · 안선화 · 김채경 · 이성훈 · 이해인 · 박성진 · 김성훈 · 이은희 · 백용수 · 오수연',
  },
  s3: {
    leads: ['김태수', '이승도', '홍수현', '김정', '추진호', '윤한상', '최창순', '김승환', '이은희', '오명석', '신진욱'],
    ensemble: ['최승순', '김철호', '안선화', '김채경', '이성훈', '이해인', '박성진', '김성훈', '박근영', '백용수', '오수연'],
    summary: '김태수 · 이승도 · 홍수현 · 김정 · 추진호 · 윤한상 · 최창순 · 김승환 · 이은희 · 오명석 · 신진욱',
  },
  s4: {
    leads: ['손용진', '조덕호', '임인영', '안영애', '오규환', '윤한상', '최창순', '김승환', '이은희', '백용수', '오수연'],
    ensemble: ['최승순', '김철호', '안선화', '김채경', '이성훈', '이해인', '박성진', '김성훈', '박근영', '오명석', '신진욱'],
    summary: '손용진 · 조덕호 · 임인영 · 안영애 · 오규환 · 윤한상 · 최창순 · 김승환 · 이은희 · 백용수 · 오수연',
  },
  s5: {
    leads: ['김태수', '이승도', '홍수현', '김정', '추진호', '이해인', '박성진', '김성훈', '박근영', '백용수', '오수연'],
    ensemble: ['손용진', '조덕호', '임인영', '안영애', '오규환', '윤한상', '최창순', '김승환', '이은희', '오명석', '신진욱'],
    summary: '김태수 · 이승도 · 홍수현 · 김정 · 추진호 · 이해인 · 박성진 · 김성훈 · 박근영 · 백용수 · 오수연',
  },
  s6: {
    leads: ['최승순', '김철호', '안선화', '김채경', '이성훈', '윤한상', '최창순', '김승환', '박근영', '오명석', '신진욱'],
    ensemble: ['김태수', '이승도', '홍수현', '김정', '추진호', '이해인', '박성진', '김성훈', '이은희', '백용수', '오수연'],
    summary: '최승순 · 김철호 · 안선화 · 김채경 · 이성훈 · 윤한상 · 최창순 · 김승환 · 박근영 · 오명석 · 신진욱',
  },
} as const;

describe('공연 정보 · 캐스팅 (원본 사이트 기준)', () => {
  it('공연 정보 문구가 원본과 일치한다', () => {
    expect(PERFORMANCE_INFO.dateRange).toBe('2월 27일 (토) — 3월 1일 (월)');
    expect(PERFORMANCE_INFO.scheduleLines).toEqual([
      '27·28일 오후 2시 · 오후 6시',
      '3월 1일 오후 1시 · 오후 5시 / 1일 2회, 총 6회',
    ]);
    expect(PERFORMANCE_INFO.venue).toBe('서일대 배양관 예다움홀');
    expect(PERFORMANCE_INFO.tagline).toBe('조국의 하늘 아래 살아갈 그 날을 위해.');
    expect(PERFORMANCE_INFO.subTagline).toBe('무대에서, 그날의 마음을 만납니다.');
  });

  it('6회차가 원본 일시와 일치한다', () => {
    expect(SHOWS.map((s) => s.dateTimeLabel)).toEqual([
      '2월 27일 (토) 오후 2시',
      '2월 27일 (토) 오후 6시',
      '2월 28일 (일) 오후 2시',
      '2월 28일 (일) 오후 6시',
      '3월 1일 (월) 오후 1시',
      '3월 1일 (월) 오후 5시',
    ]);
    expect(ROLE_ORDER).toHaveLength(11);
  });

  it.each(Object.keys(EXPECTED))('%s 캐스팅(주요 배우 11명·앙상블 11명·선택 버튼 11명 전원 표시)이 원본과 일치한다', (showId) => {
    const cast = CAST_BY_SHOW[showId];
    const expected = EXPECTED[showId as keyof typeof EXPECTED];
    expect(cast.leads.map((l) => l.role)).toEqual([...ROLE_ORDER]);
    expect(cast.leads.map((l) => l.actor)).toEqual([...expected.leads]);
    expect(cast.ensemble).toEqual([...expected.ensemble]);
    expect(showSummaryCast(showId)).toBe(expected.summary);
  });
});

describe('입금 계좌 기본값 (원본 사이트 기준)', () => {
  it('은행·계좌번호·예금주가 원본과 일치한다', () => {
    expect(siteConfig.bank.name).toBe('카카오뱅크');
    expect(siteConfig.bank.account).toBe('79422175084');
    expect(siteConfig.bank.holder).toBe('손종훈');
    expect(isBankConfigured()).toBe(true);
  });
});
