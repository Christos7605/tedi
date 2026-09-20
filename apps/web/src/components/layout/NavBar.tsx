import { Link, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { messagesApi } from '../../api/messages';
import { qk } from '../../api/query-keys';
import { useAuth } from '../../lib/auth-context';
import { Button } from '../ui/Button';

const LINK =
  'relative rounded-md px-3 py-2 text-sm font-medium text-ink-500 transition-colors duration-200 hover:text-ink-900';
const ACTIVE =
  'text-ink-900 after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brass-500';

export function NavBar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const { data: unread } = useQuery({
    queryKey: qk.messages.unread,
    queryFn: () => messagesApi.unreadCount(),
    enabled: isAuthenticated,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const handleSignOut = async () => {
    await logout();
    await navigate({ to: '/' });
  };

  const unreadCount = unread?.unread ?? 0;

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100/80 bg-paper-100/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="mr-5 flex items-center gap-2.5 rounded-md">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-md bg-ink-900 text-brass-400"
            aria-hidden
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
              <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.2a2.4 2.4 0 0 0 0 7.6V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.2a2.4 2.4 0 0 0 0-7.6V6Z" />
            </svg>
          </span>
          <span className="font-display text-[17px] font-bold tracking-tight text-ink-900">
            Box Office
          </span>
        </Link>

        <Link to="/events" className={LINK} activeProps={{ className: `${LINK} ${ACTIVE}` }}>
          Browse
        </Link>

        {isAuthenticated && (
          <>
            <Link to="/my-events" className={LINK} activeProps={{ className: `${LINK} ${ACTIVE}` }}>
              My events
            </Link>
            <Link to="/bookings" className={LINK} activeProps={{ className: `${LINK} ${ACTIVE}` }}>
              Tickets
            </Link>
            <Link
              to="/messages"
              className={`${LINK} inline-flex items-center gap-1.5`}
              activeProps={{ className: `${LINK} ${ACTIVE} inline-flex items-center gap-1.5` }}
            >
              Messages
              {unreadCount > 0 && (
                <span
                  className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-flag-600 px-1 text-[11px] font-semibold text-white"
                  aria-label={`${unreadCount} unread messages`}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
            {isAdmin && (
              <Link to="/admin" className={LINK} activeProps={{ className: `${LINK} ${ACTIVE}` }}>
                Admin
              </Link>
            )}
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <span className="hidden items-center gap-2 pr-1 text-sm text-ink-500 sm:flex">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink-100 text-[11px] font-semibold text-ink-600">
                  {user?.firstName?.[0]}
                  {user?.lastName?.[0]}
                </span>
                {user?.firstName}
              </span>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm">Create account</Button>
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}