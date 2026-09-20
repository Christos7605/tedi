import { createFileRoute, Link } from '@tanstack/react-router';
import { z } from 'zod';
import { Button } from '../components/ui/Button';
import { CodeChip } from '../components/ui/Badge';
import { TicketCard, TicketSeam } from '../components/ui/Card';

export const Route = createFileRoute('/registration-received')({
  validateSearch: z.object({ username: z.string().optional().catch(undefined) }),
  component: RegistrationReceivedPage,
});

function RegistrationReceivedPage() {
  const { username } = Route.useSearch();

  return (
    <div className="mx-auto max-w-lg py-6">
      <TicketCard className="animate-[fade-up_0.4s_cubic-bezier(0.22,1,0.36,1)_both]">
        <div className="px-8 pb-6 pt-8 text-center">
          <span
            className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-brass-100 text-brass-700"
            aria-hidden
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l2.5 2.5" />
              <circle cx="12" cy="12" r="9" />
            </svg>
          </span>
          <p className="eyebrow mb-2">Application received</p>
          <h1 className="font-display text-2xl font-bold">Waiting on approval</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-500">
            An administrator reviews every new account before it can book tickets or publish events.
            You will be able to sign in once yours is approved.
          </p>
        </div>

        <TicketSeam />

        <div className="px-8 pb-8 pt-6">
          {username && (
            <div className="mb-5 flex items-center justify-between rounded-lg bg-paper-100 px-4 py-3">
              <span className="text-[13px] text-ink-500">Your username</span>
              <CodeChip>{username}</CodeChip>
            </div>
          )}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link to="/events" className="flex-1">
              <Button variant="secondary" fullWidth>
                Browse events meanwhile
              </Button>
            </Link>
            <Link to="/login" className="flex-1">
              <Button fullWidth>Go to sign in</Button>
            </Link>
          </div>
        </div>
      </TicketCard>
    </div>
  );
}