import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { useId } from 'react';
import { cn } from '../../lib/format';

const CONTROL =
  'block w-full rounded-lg border-0 bg-white px-3.5 text-[15px] text-ink-900 shadow-subtle ' +
  'ring-1 ring-inset placeholder:text-ink-300 transition-shadow duration-200 ' +
  'focus:ring-2 focus:ring-inset disabled:bg-paper-200 disabled:text-ink-400';

const OK = 'ring-ink-100 hover:ring-ink-200 focus:ring-brass-500';
const BAD = 'ring-flag-600/40 hover:ring-flag-600/60 focus:ring-flag-600';

interface ShellProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  htmlFor: string;
  children: ReactNode;
}

function Field({ label, error, hint, required, htmlFor, children }: ShellProps) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-[13px] font-medium tracking-tight text-ink-700"
      >
        {label}
        {required && <span className="ml-0.5 text-brass-600">*</span>}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-ink-400">{hint}</p>}
      {error && (
        <p className="mt-1.5 text-xs font-medium text-flag-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
  adornment?: ReactNode;
}

export function Input({
  label,
  error,
  hint,
  required,
  adornment,
  className,
  id,
  ...props
}: InputProps) {
  const generated = useId();
  const fieldId = id ?? generated;

  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={fieldId}>
      <div className="relative">
        <input
          id={fieldId}
          aria-invalid={error ? true : undefined}
          className={cn(CONTROL, 'h-11', error ? BAD : OK, adornment && 'pr-11', className)}
          {...props}
        />
        {adornment && (
          <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
            {adornment}
          </div>
        )}
      </div>
    </Field>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
}

export function Textarea({ label, error, hint, required, className, id, ...props }: TextareaProps) {
  const generated = useId();
  const fieldId = id ?? generated;

  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={fieldId}>
      <textarea
        id={fieldId}
        rows={4}
        aria-invalid={error ? true : undefined}
        className={cn(CONTROL, 'py-2.5 leading-relaxed', error ? BAD : OK, className)}
        {...props}
      />
    </Field>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
}

export function Select({
  label,
  error,
  hint,
  required,
  className,
  id,
  children,
  ...props
}: SelectProps) {
  const generated = useId();
  const fieldId = id ?? generated;

  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={fieldId}>
      <select
        id={fieldId}
        aria-invalid={error ? true : undefined}
        className={cn(CONTROL, 'h-11 cursor-pointer pr-9', error ? BAD : OK, className)}
        {...props}
      >
        {children}
      </select>
    </Field>
  );
}

export function FieldGroup({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-4">
        <h3 className="text-sm font-semibold tracking-tight text-ink-900">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-ink-400">{description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}