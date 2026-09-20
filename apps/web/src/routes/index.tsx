import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { eventsApi } from '../api/events';
import { qk } from '../api/query-keys';
import { useAuth } from '../lib/auth-context';
import { LoginForm } from '../components/auth/LoginForm';
import { EventCard, EventCardSkeleton } from '../components/events/EventCard';
import { RecommendedEvents } from '../components/events/RecommendedEvents';
import { Button } from '../components/ui/Button';
import { Card, CardBody, TicketCard, TicketSeam } from '../components/ui/Card';

export const Route = createFileRoute('/')({ component: WelcomePage });

// Welcome page
function WelcomePage() {
  const { isAuthenticated, user } = useAuth();
  return isAuthenticated ? <SignedInHome firstName={user?.firstName ?? ''} /> : <GuestHero />;
}

// Guest view
function GuestHero() {
  const upcoming = useQuery({
    queryKey: qk.events.search({ limit: 3, sort: 'date_asc' }),
    queryFn: () => eventsApi.search({ limit: 3, sort: 'date_asc' }),
  });

  return (
    <>
      <section className="surface-ink relative isolate overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[1.05fr_380px] lg:gap-16 lg:px-8 lg:py-28">
          <div className="max-w-xl animate-[fade-up_0.5s_cubic-bezier(0.22,1,0.36,1)_both]">
            <p className="eyebrow mb-5 text-brass-400">Now on sale</p>

            <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
              Every seat in the house,
              <span className="mt-1 block text-brass-400">one counter.</span>
            </h1>

            <p className="mt-7 max-w-lg text-[17px] leading-relaxed text-ink-300">
              Search concerts, seminars and festivals, hold your tickets in a few clicks, and run
              your own events from the same account.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/events">
                <Button variant="inverse" size="lg">
                  Browse events
                </Button>
              </Link>
              <Link to="/register">
                <Button
                  size="lg"
                  className="bg-white/10 text-white ring-1 ring-inset ring-white/20 hover:bg-white/15"
                >
                  Create an account
                </Button>
              </Link>
            </div>

            <p className="mt-6 text-xs text-ink-400">Browsing needs no account. Booking does.</p>
          </div>

          <div className="w-full animate-[fade-up_0.5s_cubic-bezier(0.22,1,0.36,1)_120ms_both]">
            <TicketCard>
              <div className="px-7 pb-5 pt-7">
                <p className="eyebrow mb-1.5">Admit one</p>
                <h2 className="font-display text-xl font-bold">Sign in</h2>
              </div>
              <TicketSeam />
              <div className="px-7 pb-7 pt-6">
                <LoginForm />
                <p className="mt-5 text-center text-[13px] text-ink-500">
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
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-7 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-2">Coming up</p>
            <h2 className="font-display text-2xl font-bold">Next through the doors</h2>
          </div>
          <Link
            to="/events"
            className="text-sm font-medium text-ink-500 underline-offset-4 transition-colors hover:text-ink-900 hover:underline"
          >
            See all
          </Link>
        </div>

        {upcoming.isPending && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <EventCardSkeleton key={index} />
            ))}
          </div>
        )}

        {upcoming.data && upcoming.data.items.length > 0 && (
          <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}

        {upcoming.data && upcoming.data.items.length === 0 && (
          <p className="rounded-xl border border-dashed border-ink-200 px-6 py-12 text-center text-sm text-ink-500">
            Nothing is on sale yet. Create an account to publish the first event.
          </p>
        )}
      </section>
    </>
  );
}

// User view when he is signed in
function SignedInHome({ firstName }: { firstName: string }) {
  const upcoming = useQuery({
    queryKey: qk.events.search({ limit: 3, sort: 'date_asc' }),
    queryFn: () => eventsApi.search({ limit: 3, sort: 'date_asc' }),
  });

  const destinations = [
    {
      to: '/events' as const,
      eyebrow: 'Find',
      title: 'Browse events',
      copy: 'Search by category, date, price or place.',
    },
    {
      to: '/my-events' as const,
      eyebrow: 'Organise',
      title: 'My events',
      copy: 'Create an event, set ticket types, review bookings.',
    },
    {
      to: '/bookings' as const,
      eyebrow: 'Hold',
      title: 'My tickets',
      copy: 'Everything you have booked, newest first.',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-9">
        <p className="eyebrow mb-2">Welcome back</p>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Good to see you, {firstName}.
        </h1>
      </div>

      <div className="stagger mb-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {destinations.map((destination) => (
          <Link key={destination.to} to={destination.to}>
            <Card interactive className="h-full">
              <CardBody>
                <p className="eyebrow mb-2">{destination.eyebrow}</p>
                <h2 className="font-display text-lg font-semibold">{destination.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">{destination.copy}</p>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>

      <RecommendedEvents />

      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Coming up</p>
          <h2 className="font-display text-2xl font-bold">Next through the doors</h2>
        </div>
        <Link
          to="/events"
          className="text-sm font-medium text-ink-500 underline-offset-4 transition-colors hover:text-ink-900 hover:underline"
        >
          See all
        </Link>
      </div>

      {upcoming.isPending ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <EventCardSkeleton key={index} />
          ))}
        </div>
      ) : upcoming.data && upcoming.data.items.length > 0 ? (
        <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.data.items.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-ink-200 px-6 py-12 text-center text-sm text-ink-500">
          Nothing is on sale yet. Publish the first event from My events.
        </p>
      )}
    </div>
  );
}