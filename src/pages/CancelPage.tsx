import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search } from '../components/Icons';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { StatusBadge } from '../components/StatusBadge';
import { showLabelsFor } from '../data/shows';
import { formatPhone, validateLookupQuery, type LookupInputErrors } from '../lib/booking';
import { cn } from '../lib/cn';
import { formatDateTimeKst } from '../lib/csv';
import { getStore } from '../lib/store';
import type { Booking } from '../types';

export default function CancelPage() {
  const store = getStore();

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<LookupInputErrors>({});
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<Booking[] | null>(null);
  const [searchError, setSearchError] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice('');
    setCancelError('');
    setConfirmId(null);

    const { valid, errors: fieldErrors } = validateLookupQuery({ code, name, phone });
    if (!valid) {
      setErrors(fieldErrors);
      setSearchError('');
      return;
    }

    setErrors({});
    setSearchError('');
    setSearching(true);
    try {
      const list = await store.lookupBookings({
        code: code.trim() || undefined,
        name: name.trim() || undefined,
        phone,
      });
      setResults(list);
      setSearched(true);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : '예약을 조회하는 중 문제가 발생했습니다.');
      setResults(null);
      setSearched(false);
    } finally {
      setSearching(false);
    }
  };

  const handleCancel = async (booking: Booking) => {
    setCancellingId(booking.id);
    setCancelError('');
    try {
      const updated = await store.cancelBooking({
        bookingId: booking.id,
        code: booking.code,
        phone,
      });
      setResults((prev) => (prev ? prev.map((b) => (b.id === booking.id ? updated : b)) : prev));
      setConfirmId(null);
      setNotice('예약이 취소되었습니다.');
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : '예약을 취소하는 중 문제가 발생했습니다.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="min-h-screen font-serif">
      <SiteHeader
        right={
          <Link to="/booking" className="text-sm text-foreground/90 transition-colors hover:text-foreground">
            예매하기
          </Link>
        }
      />

      <section className="mx-auto max-w-xl px-6 pb-8 pt-16 text-center">
        <p className="wj-eyebrow">BOOKING LOOKUP</p>
        <h1 className="mt-4 text-3xl text-foreground">예약 조회·취소</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          예매 안내에 있는 예약번호와 예약 시 입력한 연락처를 함께 확인합니다.
          <br />
          예약번호를 모르면 이름과 연락처로도 조회할 수 있습니다.
        </p>

        <form onSubmit={handleSearch} noValidate className="mt-10 space-y-5 text-left">
          <div>
            <label htmlFor="cancel-code" className="wj-label">
              예약번호 <span className="text-muted-foreground/70">(예: WJ-8F3K2A)</span>
            </label>
            <input
              id="cancel-code"
              name="code"
              type="text"
              placeholder="WJ-8F3K2A"
              autoCapitalize="characters"
              autoComplete="off"
              className={cn('wj-input font-mono tracking-wider', errors.code && 'wj-input-error')}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setErrors((prev) => ({ ...prev, code: undefined, codeOrName: undefined }));
              }}
              aria-invalid={Boolean(errors.code)}
              aria-describedby={errors.code ? 'cancel-code-error' : undefined}
            />
            {errors.code && (
              <p id="cancel-code-error" className="mt-1.5 text-xs text-red-400" role="alert">
                {errors.code}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="cancel-name" className="wj-label">
              이름 <span className="text-muted-foreground/70">(예약번호를 모르면)</span>
            </label>
            <input
              id="cancel-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="예매하실 때 입력한 이름"
              className={cn('wj-input', errors.name && 'wj-input-error')}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((prev) => ({ ...prev, name: undefined, codeOrName: undefined }));
              }}
            />
          </div>

          <div>
            <label htmlFor="cancel-phone" className="wj-label">
              연락처
            </label>
            <input
              id="cancel-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="010-0000-0000 또는 01000000000"
              className={cn('wj-input', errors.phone && 'wj-input-error')}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'cancel-phone-error' : undefined}
            />
            {errors.phone && (
              <p id="cancel-phone-error" className="mt-1.5 text-xs text-red-400" role="alert">
                {errors.phone}
              </p>
            )}
          </div>

          {errors.codeOrName && (
            <p className="text-xs text-red-400" role="alert">
              {errors.codeOrName}
            </p>
          )}

          <button type="submit" className="wj-btn-primary" disabled={searching}>
            <Search className="h-4 w-4" />
            {searching ? '조회 중…' : '예약 조회하기'}
          </button>
        </form>

        {searchError && (
          <p className="mt-6 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-left text-sm text-red-300" role="alert">
            {searchError}
          </p>
        )}

        {notice && (
          <p className="mt-6 rounded-sm border border-ink-confirmed/45 bg-ink-confirmed/10 px-4 py-3 text-center text-sm text-ink-confirmed" role="status">
            {notice}
          </p>
        )}
        {cancelError && (
          <p className="mt-4 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-left text-sm text-red-300" role="alert">
            {cancelError}
          </p>
        )}

        {searched && results && results.length === 0 && (
          <div className="wj-card mt-8 p-6 text-left">
            <p className="text-sm text-foreground">일치하는 예약을 찾지 못했습니다.</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              예약번호·이름·연락처를 다시 확인해 주세요. 연락처는 예매할 때 입력한 번호와 같아야 합니다.
            </p>
          </div>
        )}

        {searched && results && results.length > 0 && (
          <div className="mt-8 space-y-4 text-left">
            {results.map((booking) => {
              const showLabels = showLabelsFor(booking.showIds);
              const isConfirming = confirmId === booking.id;
              const isCancelling = cancellingId === booking.id;
              return (
                <article key={booking.id} className="wj-card p-5 sm:p-6" aria-label={`예약 ${booking.code}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">예약번호</p>
                      <p className="mt-0.5 font-mono text-xl font-semibold tracking-[0.1em] text-foreground">
                        {booking.code}
                      </p>
                    </div>
                    <StatusBadge status={booking.status} />
                  </div>

                  <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div>
                      <dt className="text-muted-foreground">예약자</dt>
                      <dd className="mt-0.5 text-foreground">{booking.name}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">연락처</dt>
                      <dd className="mt-0.5 text-foreground">{formatPhone(booking.phone)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">인원</dt>
                      <dd className="mt-0.5 text-foreground">{booking.partySize}명</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">접수일</dt>
                      <dd className="mt-0.5 text-foreground">{formatDateTimeKst(booking.createdAt)}</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-muted-foreground">선택 회차</dt>
                      <dd className="mt-1.5 flex flex-wrap gap-2">
                        {showLabels.map((label) => (
                          <span
                            key={label}
                            className="rounded-sm border border-border bg-muted px-2.5 py-1 text-xs text-foreground"
                          >
                            {label}
                          </span>
                        ))}
                      </dd>
                    </div>
                    {(booking.cheerGuest || booking.cheerMessage) && (
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">응원</dt>
                        <dd className="mt-1 space-y-1 text-foreground">
                          {booking.cheerGuest && <p className="text-sm">To. {booking.cheerGuest}</p>}
                          {booking.cheerMessage && (
                            <p className="whitespace-pre-wrap rounded-sm border border-border/70 bg-muted/60 p-3 text-sm text-foreground/90">
                              {booking.cheerMessage}
                            </p>
                          )}
                        </dd>
                      </div>
                    )}
                    {booking.status === 'cancelled' && booking.cancelledAt && (
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">취소일</dt>
                        <dd className="mt-0.5 text-foreground">{formatDateTimeKst(booking.cancelledAt)}</dd>
                      </div>
                    )}
                  </dl>

                  {booking.status !== 'cancelled' ? (
                    isConfirming ? (
                      <div className="mt-5 rounded-sm border border-primary/50 bg-primary/10 p-4">
                        <p className="text-sm font-medium text-foreground">정말로 예약을 취소하시겠습니까?</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          취소한 예약은 되돌릴 수 없습니다. 다시 예매하셔야 합니다.
                        </p>
                        <div className="mt-4 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleCancel(booking)}
                            disabled={isCancelling}
                            className="wj-btn-primary !py-2.5 !text-sm flex-1"
                          >
                            {isCancelling ? '취소 처리 중…' : '취소 확정'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            disabled={isCancelling}
                            className="wj-btn-ghost flex-1"
                          >
                            돌아가기
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(booking.id)}
                        className="mt-5 w-full rounded-sm border border-border px-4 py-2.5 text-sm text-foreground transition-colors hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-200"
                      >
                        예약 취소하기
                      </button>
                    )
                  ) : (
                    <p className="mt-5 rounded-sm border border-border bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
                      이 예약은 취소되었습니다. 다시 예매하시려면 예매 페이지를 이용해 주세요.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-10 text-sm text-muted-foreground">
          <Link to="/booking" className="underline underline-offset-4 transition-colors hover:text-foreground">
            예매 페이지로 돌아가기
          </Link>
        </p>
      </section>

      <SiteFooter />
    </main>
  );
}
