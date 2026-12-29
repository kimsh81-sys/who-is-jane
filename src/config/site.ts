/**
 * 사이트 설정 — 계좌·관리자·Supabase 값은 모두 환경 변수(.env)로 바꿀 수 있습니다.
 * 원본 사이트의 실제 계좌번호/실명은 이 저장소에 포함되어 있지 않습니다.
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
    account: pick(env.VITE_BANK_ACCOUNT, BANK_UNSET),
    holder: pick(env.VITE_BANK_HOLDER, '예매자명 입금'),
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
