import type { ReactNode } from 'react';
import { BookingStatus, EventStatus, UserStatus } from '@tedi/shared';
import { cn } from '../../lib/format';

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'brass';

const TONES: Record<Tone, string> = {
  neutral: 'bg-ink-50 text-ink-600 ring-ink-100',
  info: 'bg-white text-ink-600 ring-ink-200',
  success: 'bg-verd-50 text-verd-700 ring-verd-100',
  warning: 'bg-brass-50 text-brass-700 ring-brass-200',
  danger: 'bg-flag-50 text-flag-700 ring-flag-100',
  brass: 'bg-brass-500 text-ink-950 ring-brass-600',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
        'ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function CodeChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'code inline-flex items-center rounded border border-dashed border-ink-200',
        'bg-paper-100 px-1.5 py-0.5 text-ink-500',
        className,
      )}
    >
      {children}
    </span>
  );
}

const EVENT_STATUS: Record<EventStatus, { label: string; tone: Tone }> = {
  [EventStatus.DRAFT]: { label: 'Draft', tone: 'neutral' },
  [EventStatus.PUBLISHED]: { label: 'On sale', tone: 'success' },
  [EventStatus.COMPLETED]: { label: 'Finished', tone: 'info' },
  [EventStatus.CANCELLED]: { label: 'Cancelled', tone: 'danger' },
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  const { label, tone } = EVENT_STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}

const BOOKING_STATUS: Record<BookingStatus, { label: string; tone: Tone }> = {
  [BookingStatus.PENDING]: { label: 'Pending', tone: 'warning' },
  [BookingStatus.CONFIRMED]: { label: 'Confirmed', tone: 'success' },
  [BookingStatus.CANCELLED]: { label: 'Cancelled', tone: 'danger' },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { label, tone } = BOOKING_STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}

const USER_STATUS: Record<UserStatus, { label: string; tone: Tone }> = {
  [UserStatus.PENDING]: { label: 'Awaiting approval', tone: 'warning' },
  [UserStatus.APPROVED]: { label: 'Approved', tone: 'success' },
  [UserStatus.REJECTED]: { label: 'Rejected', tone: 'danger' },
};

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const { label, tone } = USER_STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}