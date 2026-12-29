/**
 * 사이트 설정 — 계좌·관리자·Supabase 값은 모두 환경 변수(.env)로 바꿀 수 있습니다.
 * 기본 계좌는 원본 사이트(https://whoisjane.lovable.app/booking)의
 * "마음을 전달하는 방법" 안내이며, 승환님 요청으로 계좌번호가 변경되었습니다 (카카오뱅크 손종훈 3333235595115).
 * 사용자가 "원본대로" 반영을 지시해 공개 화면에 그대로 표시합니다.
 */

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

function pick(value: string | undefined, fallback: string): string {
  const v = (value ?? '').trim();
  return v.length > 0 ? v : fallback;
}

export const BANK_UNSET = '계좌번호 설정 필요';

export const siteConfig = {
  name: 'Who is Jane',
  slogan: '무대에서 만나요.',
  bank: {
    name: pick(env.VITE_BANK_NAME, '카카오뱅크'),
    account: pick(env.VITE_BANK_ACCOUNT, '3333235595115'),
    holder: pick(env.VITE_BANK_HOLDER, '손종훈'),
  },
  admin: {
    email: (env.VITE_ADMIN_EMAIL ?? '').trim(),
    pin: pick(env.VITE_ADMIN_PIN, '1234'),
  },
  supabase: {
    url: (env.VITE_SUPABASE_URL ?? '').trim(),
    anonKey: (env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  },
} as const;

export function isBankConfigured(): boolean {
  return siteConfig.bank.account !== BANK_UNSET;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(siteConfig.supabase.url && siteConfig.supabase.anonKey);
}
