import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { BookingConfirmation } from '../components/BookingConfirmation';
import { ArrowDown, ArrowUpRight, Check, ChevronDown } from '../components/Icons';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { isBankConfigured, siteConfig } from '../config/site';
import { CAST_BY_SHOW, PERFORMANCE_INFO, SHOWS, showSummaryCast } from '../data/shows';
import { validateBookingInput, type FieldErrors } from '../lib/booking';
import { asset, cn } from '../lib/cn';
import { BookingValidationError, getStore } from '../lib/store';
import type { Booking, CreateBookingInput } from '../types';

interface FormState {
  name: string;
  phone: string;
  email: string;
  partySize: number;
  cheerGuest: string;
  cheerMessage: string;
  consent: boolean;
}

const INITIAL_FORM: FormState = {
  name: '',
  phone: '',
  email: '',
  partySize: 1,
  cheerGuest: '',
  cheerMessage: '',
  consent: false,
};

const FIELD_ORDER: Array<keyof FieldErrors> = [
  'shows',
  'name',
  'phone',
  'email',
  'partySize',
  'cheerGuest',
  'cheerMessage',
  'consent',
];

const FIELD_ELEMENT_ID: Record<string, string> = {
  shows: 'show-options',
  name: 'booking-name',
  phone: 'booking-phone',
  email: 'booking-email',
  partySize: 'booking-party-size',
  cheerGuest: 'booking-cheer-guest',
  cheerMessage: 'booking-cheer-message',
  consent: 'booking-consent',
};

export default function BookingPage() {
  const store = getStore();
  const location = useLocation();
  const bank = siteConfig.bank;
  const bankReady = isBankConfigured();

  const [selected, setSelected] = useState<string[]>([]);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Booking | null>(null);
  const replyAnchorRef = useRef<HTMLDivElement>(null);

  const selectedLabels = useMemo(
    () => SHOWS.filter((s) => selected.includes(s.id)).map((s) => s.dateTimeLabel),
    [selected],
  );

  // /booking#reply 처럼 해시가 붙어 들어오면 해당 섹션으로 이동
  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const timer = window.setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }) as FieldErrors);
  };

  const toggleShow = (showId: string) => {
    setSelected((prev) => (prev.includes(showId) ? prev.filter((id) => id !== showId) : [...prev, showId]));
    setErrors((prev) => ({ ...prev, shows: undefined }));
  };

  const focusFirstError = (fieldErrors: FieldErrors) => {
    const first = FIELD_ORDER.find((key) => fieldErrors[key]);
    if (!first) return;
    const el = document.getElementById(FIELD_ELEMENT_ID[first] ?? '');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    (el as HTMLElement | null)?.focus?.({ preventScroll: true });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const input: CreateBookingInput = {
      name: form.name,
      phone: form.phone,
      email: form.email,
      partySize: Number(form.partySize),
      showIds: selected,
      cheerGuest: form.cheerGuest,
      cheerMessage: form.cheerMessage,
      consent: form.consent,
    };

    const { valid, errors: fieldErrors } = validateBookingInput(input);
    if (!valid) {
      setErrors(fieldErrors);
      setSubmitError('');
      focusFirstError(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setSubmitting(true);
    try {
      const booking = await store.createBooking(input);
      setCreated(booking);
      window.setTimeout(() => replyAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    } catch (err) {
      if (err instanceof BookingValidationError) {
        setErrors(err.errors);
        focusFirstError(err.errors);
      } else {
        setSubmitError(err instanceof Error ? err.message : '예약 저장 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setCreated(null);
    setSelected([]);
    setForm(INITIAL_FORM);
    setErrors({});
    setSubmitError('');
    window.setTimeout(() => replyAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  return (
    <main className="min-h-screen font-serif">
      <SiteHeader
        right={
          <a href="#reply" className="flex items-center gap-1.5 text-sm text-foreground/90 transition-colors hover:text-foreground">
            예매하기 <ArrowUpRight />
          </a>
        }
      />

      {/* ── 히어로 ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-4xl px-6 pb-8 pt-14 text-center sm:pt-20">
        <p className="wj-eyebrow animate-fade-up">INVITATION · 공연으로의 초대</p>
        <h1 className="animate-fade-up mt-5 font-calligraphy text-6xl leading-none text-foreground sm:text-7xl" style={{ animationDelay: '0.08s' }}>
          Who is Jane
        </h1>
        <p className="animate-fade-up mt-7 text-lg text-foreground/95 sm:text-xl" style={{ animationDelay: '0.16s' }}>
          {PERFORMANCE_INFO.tagline}
        </p>
        <p className="animate-fade-up mt-3 text-sm text-muted-foreground" style={{ animationDelay: '0.24s' }}>
          {PERFORMANCE_INFO.subTagline}
        </p>

        <figure className="animate-fade-up mx-auto mt-10 max-w-3xl" style={{ animationDelay: '0.32s' }}>
          <img
            src={asset('images/taegeukgi-blood.jpg')}
            alt="단지동맹 혈서 태극기 — 대한독립 네 글자를 피로 쓴 태극기"
            width={1104}
            height={816}
            className="w-full rounded-[2px] shadow-[0_28px_80px_-28px_rgba(0,0,0,0.95)]"
          />
        </figure>

        <a
          href="#performance"
          aria-label="공연 안내로 이동"
          className="mt-7 inline-flex flex-col items-center text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowDown className="animate-bounce-slow" />
        </a>
      </section>

      {/* ── 공연 정보 ───────────────────────────────────────────── */}
      <section id="performance" className="mx-auto max-w-4xl scroll-mt-4 px-6">
        <div className="border-t border-border py-14">
          <p className="wj-eyebrow">THE PERFORMANCE</p>
          <h2 className="mt-3 text-3xl text-foreground">이야기가 시작되는 날</h2>
          <div className="mt-8 border-t border-border pt-8">
            <p className="text-lg font-medium text-foreground">{PERFORMANCE_INFO.dateRange}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {PERFORMANCE_INFO.scheduleLines[0]}
              <br />
              {PERFORMANCE_INFO.scheduleLines[1]}
            </p>
            <p className="mt-4 text-base font-medium text-foreground">{PERFORMANCE_INFO.venue}</p>
          </div>
        </div>
      </section>

      {/* ── 캐스팅 ─────────────────────────────────────────────── */}
      <section id="cast" className="mx-auto max-w-4xl px-6">
        <div className="border-t border-border py-14">
          <p className="wj-eyebrow">CAST</p>
          <h2 className="mt-3 text-3xl text-foreground">당신을 기다리는 사람들</h2>

          <div className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2">
            {SHOWS.map((show) => {
              const cast = CAST_BY_SHOW[show.id];
              if (!cast) return null;
              return (
                <article key={show.id} aria-label={`${show.order}회차 캐스팅`} className="border-t border-border/80 pt-6">
                  <p className="text-xs text-muted-foreground">{show.order}회차</p>
                  <h3 className="mt-1 text-lg font-medium text-foreground">{show.dateTimeLabel}</h3>

                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                    {cast.leads.map((member) => (
                      <div key={member.role} className="flex items-baseline gap-1.5 whitespace-nowrap">
                        <dt className="text-muted-foreground">{member.role}</dt>
                        <dd className="font-medium text-foreground">{member.actor}</dd>
                      </div>
                    ))}
                  </dl>

                  <div className="mt-5 border-t border-border/60 pt-4">
                    <p className="text-xs text-muted-foreground">앙상블</p>
                    <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm font-medium text-foreground/90">
                      {cast.ensemble.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="mt-10 text-xs leading-relaxed text-muted-foreground/75">
            ※ 위 캐스팅은 화면 확인용 데모입니다. 실제 배우 명단은{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-muted-foreground">src/data/shows.ts</code>에서 교체할 수
            있습니다.
          </p>
        </div>
      </section>

      {/* ── 예매 응답 ───────────────────────────────────────────── */}
      <section id="reply" className="mx-auto max-w-4xl scroll-mt-4 px-6">
        <div className="border-t border-border pt-16 text-center">
          <p className="wj-eyebrow">YOUR REPLY</p>
          <h2 className="mt-4 font-calligraphy text-4xl leading-[1.35] text-foreground sm:text-5xl">
            공연을 예매하고,
            <br />
            마음을 전해주세요.
          </h2>
          <p className="mt-4 text-xs tracking-[0.3em] text-muted-foreground">공연 예매</p>
        </div>

        <div ref={replyAnchorRef} className="mx-auto mt-10 max-w-3xl scroll-mt-6">
          {created ? (
            <BookingConfirmation booking={created} onReset={handleReset} />
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-8">
              {/* 희망 회차 */}
              <fieldset id="show-options" tabIndex={-1} className="outline-none">
                <legend className="mb-3 text-sm text-foreground">
                  희망 회차 <span className="text-muted-foreground">(복수 선택 가능)</span>
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {SHOWS.map((show) => {
                    const active = selected.includes(show.id);
                    return (
                      <button
                        key={show.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleShow(show.id)}
                        className={cn(
                          'flex flex-col items-stretch whitespace-normal rounded-sm border p-4 text-left text-sm transition-colors',
                          active
                            ? 'border-primary bg-primary/15 ring-1 ring-primary'
                            : 'border-border bg-card hover:bg-accent hover:text-accent-foreground',
                        )}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span>
                            <span className="block font-medium text-foreground">{show.dayLabel}</span>
                            <span className="mt-0.5 block text-foreground/90">{show.timeLabel}</span>
                          </span>
                          <span
                            aria-hidden
                            className={cn(
                              'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                              active ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                            )}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                        </span>
                        <span className="mt-3 block text-xs leading-relaxed text-muted-foreground">
                          {showSummaryCast(show.id)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedLabels.length > 0 && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    선택한 회차: <span className="text-foreground/90">{selectedLabels.join(' / ')}</span>
                  </p>
                )}
                {errors.shows && (
                  <p className="mt-2 text-xs text-red-400" role="alert">
                    {errors.shows}
                  </p>
                )}
              </fieldset>

              {/* 이름 */}
              <div>
                <label htmlFor="booking-name" className="wj-label">
                  이름
                </label>
                <input
                  id="booking-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  maxLength={30}
                  className={cn('wj-input', errors.name && 'wj-input-error')}
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'booking-name-error' : undefined}
                />
                {errors.name && (
                  <p id="booking-name-error" className="mt-1.5 text-xs text-red-400" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>

              {/* 연락처 */}
              <div>
                <label htmlFor="booking-phone" className="wj-label">
                  연락처
                </label>
                <input
                  id="booking-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="010-0000-0000"
                  className={cn('wj-input', errors.phone && 'wj-input-error')}
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'booking-phone-error' : undefined}
                />
                {errors.phone && (
                  <p id="booking-phone-error" className="mt-1.5 text-xs text-red-400" role="alert">
                    {errors.phone}
                  </p>
                )}
              </div>

              {/* 메일 주소 */}
              <div>
                <label htmlFor="booking-email" className="wj-label">
                  메일 주소
                </label>
                <input
                  id="booking-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  className={cn('wj-input', errors.email && 'wj-input-error')}
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'booking-email-error' : undefined}
                />
                {errors.email && (
                  <p id="booking-email-error" className="mt-1.5 text-xs text-red-400" role="alert">
                    {errors.email}
                  </p>
                )}
              </div>

              {/* 인원 */}
              <div>
                <label htmlFor="booking-party-size" className="wj-label">
                  인원
                </label>
                <div className="relative">
                  <select
                    id="booking-party-size"
                    name="partySize"
                    className={cn('wj-input appearance-none pr-9', errors.partySize && 'wj-input-error')}
                    value={form.partySize}
                    onChange={(e) => updateField('partySize', Number(e.target.value))}
                    aria-invalid={Boolean(errors.partySize)}
                    aria-describedby={errors.partySize ? 'booking-party-size-error' : undefined}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n}명
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                </div>
                {errors.partySize && (
                  <p id="booking-party-size-error" className="mt-1.5 text-xs text-red-400" role="alert">
                    {errors.partySize}
                  </p>
                )}
              </div>

              {/* 응원하는 지인 (선택) */}
              <div>
                <label htmlFor="booking-cheer-guest" className="wj-label">
                  응원하는 지인 <span className="text-muted-foreground/70">(선택)</span>
                </label>
                <input
                  id="booking-cheer-guest"
                  name="cheerGuest"
                  type="text"
                  maxLength={40}
                  placeholder="무대 위에서 응원할 지인의 이름"
                  className={cn('wj-input', errors.cheerGuest && 'wj-input-error')}
                  value={form.cheerGuest}
                  onChange={(e) => updateField('cheerGuest', e.target.value)}
                  aria-invalid={Boolean(errors.cheerGuest)}
                  aria-describedby={errors.cheerGuest ? 'booking-cheer-guest-error' : undefined}
                />
                {errors.cheerGuest && (
                  <p id="booking-cheer-guest-error" className="mt-1.5 text-xs text-red-400" role="alert">
                    {errors.cheerGuest}
                  </p>
                )}
              </div>

              {/* 응원 메시지 (선택) */}
              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <label htmlFor="booking-cheer-message" className="text-sm text-muted-foreground">
                    지인에게 전할 응원 메시지 <span className="text-muted-foreground/70">(선택)</span>
                  </label>
                  <span className="text-[11px] text-muted-foreground/70">{form.cheerMessage.length}/300</span>
                </div>
                <textarea
                  id="booking-cheer-message"
                  name="cheerMessage"
                  rows={4}
                  maxLength={300}
                  placeholder="전하고 싶은 한마디를 적어 주세요."
                  className={cn('wj-input resize-y', errors.cheerMessage && 'wj-input-error')}
                  value={form.cheerMessage}
                  onChange={(e) => updateField('cheerMessage', e.target.value)}
                  aria-invalid={Boolean(errors.cheerMessage)}
                  aria-describedby={errors.cheerMessage ? 'booking-cheer-message-error' : undefined}
                />
                {errors.cheerMessage && (
                  <p id="booking-cheer-message-error" className="mt-1.5 text-xs text-red-400" role="alert">
                    {errors.cheerMessage}
                  </p>
                )}
              </div>

              {/* 개인정보 동의 */}
              <div className="border-t border-border pt-7">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  개인정보 수집·이용 동의: 성함, 연락처, 메일 주소와 신청 내용을 공연 예매 및 안내를 위해 수집합니다.
                  공연 종료 후 30일 이내 파기하며, 동의하지 않으면 신청할 수 없습니다.
                </p>
                <label
                  htmlFor="booking-consent"
                  className="mt-4 flex w-fit cursor-pointer items-center gap-2.5 text-sm text-foreground"
                >
                  <input
                    id="booking-consent"
                    name="consent"
                    type="checkbox"
                    className="h-4 w-4 cursor-pointer accent-[#af2b25]"
                    checked={form.consent}
                    onChange={(e) => updateField('consent', e.target.checked)}
                    aria-invalid={Boolean(errors.consent)}
                    aria-describedby={errors.consent ? 'booking-consent-error' : undefined}
                  />
                  네, 동의합니다.
                </label>
                {errors.consent && (
                  <p id="booking-consent-error" className="mt-2 text-xs text-red-400" role="alert">
                    {errors.consent}
                  </p>
                )}
              </div>

              <button type="submit" className="wj-btn-primary" disabled={submitting}>
                {submitting ? '답장 보내는 중…' : '답장 보내기'}
              </button>

              {submitError && (
                <p className="rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300" role="alert">
                  {submitError}
                </p>
              )}
            </form>
          )}
        </div>

        {/* ── 입금 안내 ─────────────────────────────────────────── */}
        <div className="mx-auto mt-16 max-w-2xl text-center">
          <div className="border-t border-border/80 pt-9">
            <p className="wj-eyebrow">마음을 전달하는 방법</p>
            <p className="mt-4 text-lg text-foreground">
              {bank.name} {bank.holder}
            </p>
            <p
              className={cn(
                'mt-1.5',
                bankReady ? 'text-xl tracking-[0.15em] text-foreground' : 'text-sm italic text-muted-foreground',
              )}
            >
              {bank.account}
            </p>
            {bankReady ? (
              <p className="mt-3 text-xs text-muted-foreground">입금자명은 예약자 성함으로 남겨 주세요. 입금 확인 순으로 확정됩니다.</p>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground/80">
                실제 계좌는 <code>.env</code>의 VITE_BANK_NAME · VITE_BANK_ACCOUNT · VITE_BANK_HOLDER 로 설정합니다.
              </p>
            )}
          </div>

          <div className="mt-14 border-t border-border/80 pt-10">
            <p className="text-lg text-foreground">{siteConfig.slogan}</p>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
