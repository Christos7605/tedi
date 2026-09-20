import type { ReactNode } from 'react';
import { cn } from '../../lib/format';

type Tone = 'info' | 'success' | 'warning' | 'error';

const TONES: Record<Tone, { box: string; bar: string }> = {
  info: { box: 'bg-ink-50 text-ink-700', bar: 'bg-ink-300' },
  success: { box: 'bg-verd-50 text-verd-700', bar: 'bg-verd-600' },
  warning: { box: 'bg-brass-50 text-brass-800', bar: 'bg-brass-500' },
  error: { box: 'bg-flag-50 text-flag-700', bar: 'bg-flag-600' },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { box, bar } = TONES[tone];

  return (
    <div
      role={tone === 'error' || tone === 'warning' ? 'alert' : undefined}
      className={cn('relative overflow-hidden rounded-lg py-3 pl-5 pr-4 text-sm', box, className)}
    >
      <span className={cn('absolute inset-y-0 left-0 w-1', bar)} aria-hidden />
      {title && <p className="font-semibold tracking-tight">{title}</p>}
      {children && <div className={cn(title && 'mt-1', 'leading-relaxed')}>{children}</div>}
    </div>
  );
}