import { cn } from '../lib/cn';
import { BOOKING_STATUS_LABEL, type BookingStatus } from '../types';

const STATUS_STYLE: Record<BookingStatus, string> = {
  pending: 'border-ink-pending/45 bg-ink-pending/10 text-ink-pending',
  confirmed: 'border-ink-confirmed/45 bg-ink-confirmed/10 text-ink-confirmed',
  cancelled: 'border-border bg-muted text-muted-foreground',
};

export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs leading-5',
        STATUS_STYLE[status],
        className,
      )}
    >
      {BOOKING_STATUS_LABEL[status]}
    </span>
  );
}
