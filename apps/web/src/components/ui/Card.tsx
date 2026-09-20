import type { ReactNode } from 'react';
import { cn } from '../../lib/format';

export function Card({
  className,
  children,
  interactive = false,
}: {
  className?: string;
  children: ReactNode;
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-xl bg-white shadow-subtle ring-1 ring-ink-100/70',
        interactive &&
          'transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ' +
            'hover:-translate-y-0.5 hover:shadow-float hover:ring-ink-200',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-ink-100/70 px-5 py-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 className="truncate text-base font-semibold text-ink-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('px-5 py-5', className)}>{children}</div>;
}

export function CardFooter({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('border-t border-ink-100/70 bg-paper-50 px-5 py-3.5', className)}>
      {children}
    </div>
  );
}

export function TicketCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn('ticket', className)}>{children}</div>;
}

export function TicketSeam() {
  return <div className="ticket-seam" aria-hidden />;
}