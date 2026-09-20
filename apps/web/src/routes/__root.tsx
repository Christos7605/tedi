import { createRootRouteWithContext, Outlet, useRouterState } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import type { QueryClient } from '@tanstack/react-query';
import { AppShell } from '../components/layout/AppShell';
import { PageSpinner } from '../components/ui/Spinner';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import type { AuthState } from '../lib/auth-context';

export interface RouterContext {
  queryClient: QueryClient;
  auth: AuthState;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  pendingComponent: () => (
    <AppShell>
      <PageSpinner />
    </AppShell>
  ),
  errorComponent: ({ error, reset }) => (
    <AppShell>
      <div className="mx-auto max-w-lg">
        <Alert tone="error" title="This page could not load">
          {error instanceof Error ? error.message : 'An unexpected error occurred.'}
          <div className="mt-3">
            <Button size="sm" variant="secondary" onClick={reset}>
              Try again
            </Button>
          </div>
        </Alert>
      </div>
    </AppShell>
  ),
  notFoundComponent: () => (
    <AppShell>
      <div className="mx-auto max-w-lg text-center">
        <p className="eyebrow mb-3">404</p>
        <h1 className="font-display text-2xl font-bold">No such page</h1>
        <p className="mt-2 text-sm text-ink-500">
          The address does not match anything here. Check the link, or start from the browse page.
        </p>
      </div>
    </AppShell>
  ),
});

function RootLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const bleed = pathname === '/';

  return (
    <AppShell bleed={bleed}>
      <Outlet />
      {import.meta.env.DEV && (
        <>
          <TanStackRouterDevtools position="bottom-right" />
          <ReactQueryDevtools initialIsOpen={false} />
        </>
      )}
    </AppShell>
  );
}