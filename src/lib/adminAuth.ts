import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, siteConfig } from '../config/site';

export const ADMIN_SESSION_KEY = 'who-is-jane.admin.session.v1';

// ── 로컬 모드 PIN ───────────────────────────────────────────────────────────

export function isLocalAdminAuthed(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'ok';
  } catch {
    return false;
  }
}

export function loginLocalAdmin(pin: string): boolean {
  if (pin.trim() === siteConfig.admin.pin) {
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'ok');
    } catch {
      /* 저장 불가 환경 */
    }
    return true;
  }
  return false;
}

export function logoutLocalAdmin(): void {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    /* noop */
  }
}

// ── Supabase Auth (관리자 이메일 + 비밀번호) ─────────────────────────────────

let authClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!authClient) {
    authClient = createClient(siteConfig.supabase.url, siteConfig.supabase.anonKey);
  }
  return authClient;
}

export type AdminLoginResult = { ok: true } | { ok: false; error: string };

export async function signInSupabaseAdmin(email: string, password: string): Promise<AdminLoginResult> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: 'Supabase가 설정되지 않았습니다.' };
  if (!email.trim() || !password) return { ok: false, error: '이메일과 비밀번호를 입력해 주세요.' };

  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.user) {
    return { ok: false, error: '이메일 또는 비밀번호가 올바르지 않습니다.' };
  }

  if (
    siteConfig.admin.email &&
    (data.user.email ?? '').toLowerCase() !== siteConfig.admin.email.toLowerCase()
  ) {
    await sb.auth.signOut();
    return { ok: false, error: '지정된 관리자 계정이 아닙니다.' };
  }

  // admins 테이블에 등록된 관리자만 통과 (RLS: 본인 행만 조회 가능)
  const { data: adminRow, error: adminError } = await sb
    .from('admins')
    .select('user_id')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (adminError || !adminRow) {
    await sb.auth.signOut();
    return {
      ok: false,
      error: '관리자 권한이 없는 계정입니다. Supabase의 admins 테이블에 이 계정을 등록해 주세요.',
    };
  }

  return { ok: true };
}
