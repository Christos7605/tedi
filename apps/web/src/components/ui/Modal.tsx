import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/format';

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  busy?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  onCloseRef.current = onClose;
  busyRef.current = busy;
  const hasFocused = useRef(false);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busyRef.current) {
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab' || !panelRef.current) return;

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let frame = 0;
    if (!hasFocused.current) {
      hasFocused.current = true;
      frame = requestAnimationFrame(() => {
        const panel = panelRef.current;
        if (!panel) return;
        if (panel.contains(document.activeElement)) return;
        const target =
          panel.querySelector<HTMLElement>('input:not([type="hidden"]), textarea') ??
          panel.querySelector<HTMLElement>('button:not([disabled]), [href]');
        target?.focus();
      });
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      if (frame) cancelAnimationFrame(frame);
      hasFocused.current = false;
      previouslyFocused.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-end justify-center p-4 sm:items-center">
      <div
        className="absolute inset-0 bg-ink-950/45 backdrop-blur-[2px] animate-[fade-in_0.2s_ease-out_both]"
        onClick={() => !busy && onClose()}
        aria-hidden
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-float',
          'animate-[fade-up_0.28s_cubic-bezier(0.22,1,0.36,1)_both]',
        )}
      >
        <div className="px-6 pb-5 pt-6">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          {description && (
            <div className="mt-1.5 text-sm leading-relaxed text-ink-500">{description}</div>
          )}
        </div>

        {children && <div className="px-6 pb-5">{children}</div>}

        {footer && <div className="border-t border-ink-100 bg-paper-50 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}