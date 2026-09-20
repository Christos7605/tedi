import type { ReactNode } from 'react';
import { NavBar } from './NavBar';

export function AppShell({
  children,
  bleed = false,
}: {
  children: ReactNode;
  bleed?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <NavBar />
      {bleed ? (
        <main className="flex-1">{children}</main>
      ) : (
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
          {children}
        </main>
      )}
      <footer className="border-t border-ink-100/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-ink-400 sm:flex-row sm:px-6 lg:px-8">
          <p>Box Office — event management and electronic ticket booking</p>
          <p className="code">Web Application Technologies</p>
        </div>
      </footer>
    </div>
  );
}