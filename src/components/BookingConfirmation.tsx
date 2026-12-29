import { useState } from 'react';
import { Link } from 'react-router-dom';
import { isBankConfigured, siteConfig } from '../config/site';
import { showLabelsFor } from '../data/shows';
import { formatPhone } from '../lib/booking';
import { cn } from '../lib/cn';
import { formatDateTimeKst } from '../lib/csv';
import type { Booking } from '../types';
import { Check, Copy } from './Icons';
import { StatusBadge } from './StatusBadge';

interface Props {
  booking: Booking;
  onReset: () => void;
}

export function BookingConfirmation({ booking, onReset }: Props) {
  const [copied, setCopied] = useState<'idle' | 'done' | 'fail'>('idle');
  const showLabels = showLabelsFor(booking.showIds);
  const bank = siteConfig.bank;
  const bankReady = isBankConfigured();

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(booking.code);
      setCopied('done');
      window.setTimeout(() => setCopied('idle'), 2000);
    } catch {
      setCopied('fail');
    }
  };

  return (
    <div className="wj-card animate-fade-up p-6 text-left sm:p-8" role="status" aria-live="polite">
      <p className="wj-eyebrow">YOUR REPLY · 접수 완료</p>
      <h3 className="mt-3 text-2xl text-foreground">예약이 접수되었습니다.</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        입금이 확인되면 예약이 확정됩니다. 아래 예약번호를 꼭 보관해 주세요.
      </p>

      <div className="mt-6 rounded-sm border border-primary/50 bg-primary/10 p-5">
        <p className="text-xs tracking-[0.2em] text-muted-foreground">예약번호</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="font-mono text-3xl font-semibold tracking-[0.12em] text-foreground" data-testid="booking-code">
            {booking.code}
          </span>
          <button type="button" onClick={copyCode} className="wj-btn-ghost !px-3 !py-1.5 text-xs">
            {copied === 'done' ? (
              <>
                <Check className="h-3.5 w-3.5" /> 복사됨
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> {copied === 'fail' ? '복사 실패' : '복사'}
              </>
            )}
          </button>
        </div>
      </div>

      <dl className="mt-6 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">이름</dt>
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
          <dt className="text-muted-foreground">상태</dt>
          <dd className="mt-0.5">
            <StatusBadge status={booking.status} /> <span className="text-xs text-muted-foreground">(입금 확인 후 확정)</span>
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">접수일</dt>
          <dd className="mt-0.5 text-foreground">{formatDateTimeKst(booking.createdAt)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-muted-foreground">희망 회차</dt>
          <dd className="mt-1">
            <ul className="flex flex-wrap gap-2">
              {showLabels.map((label) => (
                <li key={label} className="rounded-sm border border-border bg-muted px-2.5 py-1 text-xs text-foreground">
                  {label}
                </li>
              ))}
            </ul>
          </dd>
        </div>
        {(booking.cheerGuest || booking.cheerMessage) && (
          <div className="sm:col-span-2">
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
      </dl>

      <div className="mt-7 border-t border-border pt-6">
        <p className="wj-eyebrow">마음을 전달하는 방법</p>
        <p className="mt-3 text-base text-foreground">
          {bank.name} {bank.holder}
        </p>
        <p
          className={cn(
            'mt-1 tracking-[0.12em]',
            bankReady ? 'text-xl text-foreground' : 'text-sm italic text-muted-foreground',
          )}
        >
          {bank.account}
        </p>
        {bankReady ? (
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            아래 계좌로 입금해 주세요. 입금자명은 예약자 성함({booking.name})으로 남겨 주세요.
            <br />
            입금 확인 순으로 예약이 확정되며, 확정 여부는 예약 조회 페이지에서 확인할 수 있습니다.
          </p>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground/80">
            아직 입금 계좌가 설정되지 않았습니다. <code>.env</code>의 VITE_BANK_NAME · VITE_BANK_ACCOUNT ·
            VITE_BANK_HOLDER 값을 설정하면 이곳에 계좌가 표시됩니다.
          </p>
        )}
      </div>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Link to="/cancel" className="wj-btn-primary sm:flex-1">
          예약 조회·취소 페이지로 이동
        </Link>
        <button type="button" onClick={onReset} className="wj-btn-ghost sm:flex-1">
          다른 예약 하기
        </button>
      </div>
    </div>
  );
}
