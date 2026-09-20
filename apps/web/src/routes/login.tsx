import { createFileRoute, Link } from '@tanstack/react-router';
import { z } from 'zod';
import { requireGuest } from '../lib/guards';
import { LoginForm } from '../components/auth/LoginForm';
import { TicketCard, TicketSeam } from '../components/ui/Card';

const loginSearchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
});

export const Route = createFileRoute('/login')({
  validateSearch: loginSearchSchema,
  beforeLoad: ({ context }) => requireGuest(context.auth),
  component: LoginPage,
});

function LoginPage() {
  const { redirect } = Route.useSearch();

  return (
    <div className="mx-auto max-w-md py-6">
      <TicketCard className="animate-[fade-up_0.4s_cubic-bezier(0.22,1,0.36,1)_both]">
        <div className="px-7 pb-5 pt-7">
          <p className="eyebrow mb-1.5">Admit one</p>
          <h1 className="font-display text-2xl font-bold">Sign in</h1>
          <p className="mt-1.5 text-sm text-ink-500">
            {redirect
              ? 'Sign in to continue where you left off.'
              : 'Use the username and password from your account.'}
          </p>
        </div>
        <TicketSeam />
        <div className="px-7 pb-7 pt-6">
          <LoginForm redirectTo={redirect ?? '/'} />
          <p className="mt-6 text-center text-[13px] text-ink-500">
            No account yet?{' '}
            <Link
              to="/register"
              className="font-medium text-brass-600 underline-offset-4 hover:underline"
            >
              Register
            </Link>
          </p>
        </div>
      </TicketCard>
    </div>
  );
}