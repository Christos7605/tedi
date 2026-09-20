import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/format';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-ink-900 text-paper-50 shadow-subtle hover:bg-ink-800 hover:shadow-raised active:bg-ink-950',
  secondary:
    'bg-white text-ink-800 ring-1 ring-inset ring-ink-100 shadow-subtle hover:ring-ink-200 hover:bg-paper-50 hover:shadow-raised',
  ghost: 'bg-transparent text-ink-600 hover:bg-ink-50 hover:text-ink-900',
  danger: 'bg-flag-600 text-white shadow-subtle hover:bg-flag-700 hover:shadow-raised',
  inverse:
    'bg-brass-500 text-ink-950 shadow-subtle hover:bg-brass-400 hover:shadow-float active:bg-brass-600',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-[15px]',
};

const BASE =
  'group relative inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-medium ' +
  'transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ' +
  'hover:-translate-y-px active:translate-y-0 active:duration-75';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        BASE,
        'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      className={cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && 'w-full', className)}
      {...props}
    >
      {children}
    </a>
  );
}