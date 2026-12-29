import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Download } from '../components/Icons';
import { SiteHeader } from '../components/SiteHeader';
import { StatusBadge } from '../components/StatusBadge';
import { isSupabaseConfigured, siteConfig } from '../config/site';
import { SHOWS, showLabelsFor } from '../data/shows';
import {
  CANCEL_CONFIRM_MESSAGE,
  DEFAULT_ADMIN_FILTER,
  computeShowStats,
  computeStats,
  filterBookings,
  shouldProceedCancel,
  sortByCreatedDesc,
  type AdminFilter,
} from '../lib/admin';
import {
  getSupabaseClient,
  isLocalAdminAuthed,
  loginLocalAdmin,
  logoutLocalAdmin,
  signInSupabaseAdmin,
} from '../lib/adminAuth';
import { formatKoreanPhone } from '../lib/booking';
import { cn } from '../lib/cn';
import { bookingsToCsv, csvFileName, downloadCsv, formatDateTimeKst } from '../lib/csv';
import { getStore } from '../lib/store';
import { BOOKING_STATUS_LABEL, type Booking, type BookingStatus } from '../types';

export default function AdminPage() {
  return isSupabaseConfigured() ? <SupabaseAdminGate /> : <LocalAdminGate />;
}

// ── 공통 로그인 레이아웃 ─────────────────────────────────────────────────────

function AdminLoginLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-16 font-serif">
      <p className="font-calligraphy text-3xl text-foreground">Who is Jane</p>
      <h1 className="mt-4 text-2xl text-foreground">예매 관리</h1>
      <div className="mt-8 w-full max-w-sm">{children}</div>
      <p className="mt-10 text-xs text-muted-foreground">
        <Link to="/" className="underline underline-offset-4 transition-colors hover:text-foreground">
          예매 페이지로 돌아가기
        </Link>
      </p>
    </main>
  );
}

// ── 로컬 모드 (PIN) ─────────────────────────────────────────────────────────

function LocalAdminGate() {
  const [authed, setAuthed] = useState(isLocalAdminAuthed);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (authed) {
    return (
      <AdminDashboard
        onLogout={() => {
          logoutLocalAdmin();
          setAuthed(false);
          setPin('');
        }}
      />
    );
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loginLocalAdmin(pin)) {
      setAuthed(true);
      setError('');
      setPin('');
    } else {
      setError('PIN이 올바르지 않습니다.');
    }
  };

  return (
    <AdminLoginLayout>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-center text-sm leading-relaxed text-muted-foreground">관리자 PIN을 입력해 주세요.</p>
        <div>
          <label htmlFor="admin-pin" className="wj-label">
            관리자 PIN
          </label>
          <input
            id="admin-pin"
            name="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            className={cn('wj-input text-center text-lg tracking-[0.4em]', error && 'wj-input-error')}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setError('');
            }}
            aria-invalid={Boolean(error)}
          />
          {error && (
            <p className="mt-1.5 text-xs text-red-400" role="alert">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="wj-btn-primary">
          입장하기
        </button>
        <p className="rounded-sm border border-border bg-card px-4 py-3 text-center text-xs leading-relaxed text-muted-foreground">
          로컬 모드 체험용 PIN: <span className="font-mono text-foreground">{siteConfig.admin.pin}</span>
          <br />
          <code>VITE_ADMIN_PIN</code>으로 변경 가능 · Supabase 연결 시 이메일 로그인으로 전환
        </p>
      </form>
    </AdminLoginLayout>
  );
}

// ── Supabase 모드 (이메일 + 비밀번호) ────────────────────────────────────────

function SupabaseAdminGate() {
  const sb = getSupabaseClient();
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState(siteConfig.admin.email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sb) {
      setChecking(false);
      return;
    }
    let mounted = true;
    void sb.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setAuthed(Boolean(data.session));
      setChecking(false);
    });
    const { data: subscription } = sb.auth.onAuthStateChange((_event, session) => {
      setAuthed(Boolean(session));
    });
    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [sb]);

  if (checking) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">확인 중…</main>;
  }

  if (authed) {
    return (
      <AdminDashboard
        onLogout={async () => {
          await sb?.auth.signOut();
          setAuthed(false);
        }}
      />
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const result = await signInSupabaseAdmin(email, password);
    if (result.ok) {
      setAuthed(true);
      setPassword('');
    } else {
      setError(result.error);
    }
    setBusy(false);
  };

  return (
    <AdminLoginLayout>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-center text-sm leading-relaxed text-muted-foreground">
          지정된 관리자 계정으로 로그인해 주세요.
        </p>
        <div>
          <label htmlFor="admin-email" className="wj-label">
            이메일
          </label>
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            className="wj-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="admin-password" className="wj-label">
            비밀번호
          </label>
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="wj-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p className="text-xs text-red-400" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="wj-btn-primary" disabled={busy}>
          {busy ? '로그인 중…' : '로그인'}
        </button>
      </form>
    </AdminLoginLayout>
  );
}

// ── 대시보드 ────────────────────────────────────────────────────────────────

const STATUS_ORDER: Array<BookingStatus | 'all'> = ['all', 'pending', 'confirmed', 'cancelled'];

function AdminDashboard({ onLogout }: { onLogout: () => void | Promise<void> }) {
  const store = getStore();
  const localMode = store.mode === 'local';

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<AdminFilter>(DEFAULT_ADMIN_FILTER);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await store.listBookings();
      setBookings(sortByCreatedDesc(list));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '예약 목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [store]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => computeStats(bookings), [bookings]);
  const showStats = useMemo(() => computeShowStats(bookings, SHOWS.map((s) => s.id)), [bookings]);
  const filtered = useMemo(() => filterBookings(bookings, filter), [bookings, filter]);
  const hasSample = bookings.some((b) => b.isSample);
  const filteredPeople = useMemo(
    () => filtered.filter((b) => b.status !== 'cancelled').reduce((sum, b) => sum + b.partySize, 0),
    [filtered],
  );

  const handleStatus = async (id: string, status: BookingStatus) => {
    if (status === 'cancelled' && !shouldProceedCancel((message) => window.confirm(message))) return;
    setBusyId(id);
    setActionError('');
    try {
      const updated = await store.updateBookingStatus(id, status);
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '상태를 변경하지 못했습니다.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSeed = async () => {
    if (!store.seedSampleBookings) return;
    setSeeding(true);
    setActionError('');
    try {
      const list = await store.seedSampleBookings();
      setBookings(sortByCreatedDesc(list));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '샘플 데이터를 넣지 못했습니다.');
    } finally {
      setSeeding(false);
    }
  };

  const handleClearSamples = async () => {
    if (!store.clearSampleBookings) return;
    setSeeding(true);
    setActionError('');
    try {
      await store.clearSampleBookings();
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '샘플 데이터를 삭제하지 못했습니다.');
    } finally {
      setSeeding(false);
    }
  };

  const handleCsv = () => {
    const csv = bookingsToCsv(filtered, (showId) => showLabelsFor([showId])[0] ?? showId);
    downloadCsv(csvFileName(), csv);
  };

  const cards: Array<{ label: string; value: number; hint?: string; accent?: string }> = [
    { label: '총 예매', value: stats.totalBookings, hint: '취소 포함' },
    { label: '총 인원', value: stats.totalPeople, hint: '취소 제외' },
    { label: '예약 접수', value: stats.pending, accent: 'text-ink-pending' },
    { label: '확정', value: stats.confirmed, accent: 'text-ink-confirmed' },
    { label: '취소', value: stats.cancelled, accent: 'text-muted-foreground' },
  ];

  return (
    <main className="min-h-screen font-serif">
      <SiteHeader
        right={
          <>
            <Link to="/booking" className="text-muted-foreground transition-colors hover:text-foreground">
              예매 페이지
            </Link>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="wj-btn-ghost !px-3 !py-1.5 text-xs"
            >
              로그아웃
            </button>
          </>
        }
      />

      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="wj-eyebrow">ADMIN</p>
            <h1 className="mt-2 text-3xl text-foreground">예매 관리</h1>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {localMode ? (
              <span className="rounded-full border border-border px-3 py-1">로컬 저장 모드 · 이 브라우저에 저장</span>
            ) : (
              <span className="rounded-full border border-ink-confirmed/45 bg-ink-confirmed/10 px-3 py-1 text-ink-confirmed">
                Supabase 연결됨
              </span>
            )}
            <button type="button" onClick={() => void load()} className="wj-btn-ghost !px-3 !py-1.5 text-xs">
              새로고침
            </button>
          </div>
        </div>

        {/* 요약 카드 */}
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {cards.map((card) => (
            <div key={card.label} className="wj-card px-4 py-4">
              <p className="text-xs text-muted-foreground">{card.label}</p>
              <p className={cn('mt-1.5 text-2xl font-semibold tabular-nums text-foreground', card.accent)}>
                {card.value}
              </p>
              {card.hint && <p className="mt-0.5 text-[10px] text-muted-foreground/70">{card.hint}</p>}
            </div>
          ))}
        </div>

        {/* 회차별 누적 현황 */}
        <div className="wj-card mt-7 overflow-hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-4 py-3">
            <p className="text-sm text-foreground">회차별 누적 현황</p>
            <p className="text-[11px] text-muted-foreground">취소 제외 인원 · 여러 회차 선택 시 각 회차에 포함</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-normal">회차</th>
                  <th className="px-4 py-2.5 text-right font-normal">건수</th>
                  <th className="px-4 py-2.5 text-right font-normal">총 인원 (취소 제외)</th>
                  <th className="px-4 py-2.5 text-right font-normal">예약 접수</th>
                  <th className="px-4 py-2.5 text-right font-normal">확정</th>
                  <th className="px-4 py-2.5 text-right font-normal">취소</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {showStats.map((row) => {
                  const show = SHOWS.find((s) => s.id === row.showId);
                  return (
                    <tr key={row.showId}>
                      <td className="px-4 py-2.5 text-foreground">{show?.dateTimeLabel ?? row.showId}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-foreground">{row.bookings}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-foreground">{row.people}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-ink-pending">{row.pending}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-ink-confirmed">{row.confirmed}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{row.cancelled}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-border bg-muted/40">
                <tr className="font-medium text-foreground">
                  <td className="px-4 py-2.5">합계</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{stats.totalBookings}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{stats.totalPeople}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-ink-pending">{stats.pending}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-ink-confirmed">{stats.confirmed}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{stats.cancelled}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* 필터 */}
        <div className="mt-7 grid gap-3 md:grid-cols-4">
          <div>
            <label htmlFor="admin-filter-show" className="wj-label !mb-1.5 text-xs">
              회차
            </label>
            <select
              id="admin-filter-show"
              className="wj-input !py-2 text-sm"
              value={filter.showId}
              onChange={(e) => setFilter((prev) => ({ ...prev, showId: e.target.value }))}
            >
              <option value="all">전체 회차</option>
              {SHOWS.map((show) => (
                <option key={show.id} value={show.id}>
                  {show.dateTimeLabel}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="admin-filter-status" className="wj-label !mb-1.5 text-xs">
              상태
            </label>
            <select
              id="admin-filter-status"
              className="wj-input !py-2 text-sm"
              value={filter.status}
              onChange={(e) => setFilter((prev) => ({ ...prev, status: e.target.value as AdminFilter['status'] }))}
            >
              {STATUS_ORDER.map((status) => (
                <option key={status} value={status}>
                  {status === 'all' ? '전체' : BOOKING_STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="admin-filter-query" className="wj-label !mb-1.5 text-xs">
              검색
            </label>
            <input
              id="admin-filter-query"
              type="search"
              placeholder="이름 · 연락처 · 예약번호 · 메일 검색"
              className="wj-input !py-2 text-sm"
              value={filter.query}
              onChange={(e) => setFilter((prev) => ({ ...prev, query: e.target.value }))}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            표시 중 <span className="text-foreground">{filtered.length}</span>건 ·{' '}
            <span className="text-foreground">{filteredPeople}</span>명
            {(filter.showId !== 'all' || filter.status !== 'all' || filter.query.trim()) && ' (필터 적용)'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCsv}
              disabled={filtered.length === 0}
              className="wj-btn-ghost !px-3 !py-1.5 text-xs"
            >
              <Download /> CSV 다운로드
            </button>
          </div>
        </div>

        {localMode && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>로컬 저장 모드 — 예약은 이 브라우저(localStorage)에 저장됩니다.</span>
            {hasSample ? (
              <button
                type="button"
                onClick={() => void handleClearSamples()}
                disabled={seeding}
                className="underline underline-offset-2 transition-colors hover:text-foreground disabled:opacity-50"
              >
                샘플 데이터 삭제
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSeed()}
                disabled={seeding}
                className="underline underline-offset-2 transition-colors hover:text-foreground disabled:opacity-50"
              >
                샘플 데이터 채우기 (화면 미리보기용)
              </button>
            )}
          </div>
        )}

        {loadError && (
          <p className="mt-5 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300" role="alert">
            {loadError}
          </p>
        )}
        {actionError && (
          <p className="mt-5 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300" role="alert">
            {actionError}
          </p>
        )}

        {loading ? (
          <p className="mt-10 text-center text-sm text-muted-foreground">예약 목록을 불러오는 중…</p>
        ) : filtered.length === 0 ? (
          <div className="wj-card mt-6 p-10 text-center text-sm text-muted-foreground">
            {bookings.length === 0 ? (
              <>
                <p className="text-foreground">아직 예약이 없습니다.</p>
                {localMode && (
                  <p className="mt-2 text-xs">샘플 데이터를 넣어 관리 화면을 미리 볼 수 있습니다.</p>
                )}
                {localMode && (
                  <button
                    type="button"
                    onClick={() => void handleSeed()}
                    disabled={seeding}
                    className="wj-btn-ghost mt-4"
                  >
                    샘플 데이터 채우기
                  </button>
                )}
              </>
            ) : (
              <p>필터 조건에 맞는 예약이 없습니다.</p>
            )}
          </div>
        ) : (
          <>
            {/* 데스크톱 테이블 */}
            <div className="wj-card mt-6 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-normal">예약번호 / 접수</th>
                    <th className="px-4 py-3 font-normal">예약자</th>
                    <th className="px-4 py-3 font-normal">희망 회차</th>
                    <th className="px-4 py-3 font-normal">인원</th>
                    <th className="px-4 py-3 font-normal">응원</th>
                    <th className="px-4 py-3 font-normal">상태</th>
                    <th className="px-4 py-3 text-right font-normal">관리</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filtered.map((b) => (
                    <tr key={b.id} className="align-top">
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-[13px] font-semibold tracking-wider text-foreground">
                          {b.code}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">{formatDateTimeKst(b.createdAt)}</div>
                        {b.isSample && (
                          <span className="mt-1 inline-block rounded-sm border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            샘플
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-foreground">{b.name}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{formatKoreanPhone(b.phone)}</div>
                        <div className="text-xs text-muted-foreground">{b.email}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <ul className="space-y-0.5 text-xs text-foreground/90">
                          {showLabelsFor(b.showIds).map((label) => (
                            <li key={label}>{label}</li>
                          ))}
                        </ul>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-foreground">{b.partySize}명</td>
                      <td className="max-w-[220px] px-4 py-3.5">
                        {b.cheerGuest || b.cheerMessage ? (
                          <>
                            {b.cheerGuest && <div className="text-xs text-foreground">To. {b.cheerGuest}</div>}
                            {b.cheerMessage && (
                              <p
                                className="mt-0.5 line-clamp-3 break-words text-xs leading-relaxed text-muted-foreground"
                                title={b.cheerMessage}
                              >
                                {b.cheerMessage}
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground/50">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={b.status} />
                        {b.status === 'cancelled' && b.cancelledAt && (
                          <div className="mt-1 text-[10px] text-muted-foreground">{formatDateTimeKst(b.cancelledAt)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <StatusActions booking={b} busy={busyId === b.id} onStatus={handleStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 모바일 카드 */}
            <div className="mt-6 space-y-3 md:hidden">
              {filtered.map((b) => (
                <article key={b.id} className="wj-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[13px] font-semibold tracking-wider text-foreground">{b.code}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{formatDateTimeKst(b.createdAt)}</p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="mt-3 space-y-1 text-sm">
                    <p className="text-foreground">
                      {b.name} <span className="text-muted-foreground">· {b.partySize}명</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{formatKoreanPhone(b.phone)}</p>
                    <p className="text-xs text-muted-foreground">{b.email}</p>
                    <p className="pt-1 text-xs text-foreground/90">{showLabelsFor(b.showIds).join(' / ')}</p>
                    {(b.cheerGuest || b.cheerMessage) && (
                      <p className="pt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                        {b.cheerGuest ? `To. ${b.cheerGuest} — ` : ''}
                        {b.cheerMessage ?? ''}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 flex justify-end">
                    <StatusActions booking={b} busy={busyId === b.id} onStatus={handleStatus} />
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

function StatusActions({
  booking,
  busy,
  onStatus,
}: {
  booking: Booking;
  busy: boolean;
  onStatus: (id: string, status: BookingStatus) => void | Promise<void>;
}) {
  const neutral =
    'rounded-sm border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50';
  const confirmBtn =
    'rounded-sm border border-ink-confirmed/60 bg-ink-confirmed/10 px-2.5 py-1 text-xs text-ink-confirmed transition-colors hover:bg-ink-confirmed/20 disabled:opacity-50';
  const cancelBtn =
    'rounded-sm border border-red-500/50 bg-red-500/10 px-2.5 py-1 text-xs text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-50';

  return (
    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
      {booking.status === 'pending' && (
        <>
          <button type="button" disabled={busy} onClick={() => onStatus(booking.id, 'confirmed')} className={confirmBtn}>
            확정
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onStatus(booking.id, 'cancelled')}
            className={cancelBtn}
            title={CANCEL_CONFIRM_MESSAGE}
          >
            취소
          </button>
        </>
      )}
      {booking.status === 'confirmed' && (
        <>
          <button type="button" disabled={busy} onClick={() => onStatus(booking.id, 'pending')} className={neutral}>
            접수로
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onStatus(booking.id, 'cancelled')}
            className={cancelBtn}
            title={CANCEL_CONFIRM_MESSAGE}
          >
            취소
          </button>
        </>
      )}
      {booking.status === 'cancelled' && (
        <>
          <span className="px-1.5 py-1 text-xs text-muted-foreground">취소됨</span>
          <button type="button" disabled={busy} onClick={() => onStatus(booking.id, 'pending')} className={neutral}>
            복구
          </button>
        </>
      )}
    </div>
  );
}
