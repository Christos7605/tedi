import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { UserStatus } from '@tedi/shared';
import { usersApi } from '../../api/users';
import { qk } from '../../api/query-keys';

const LINK =
  'relative rounded-lg px-3.5 py-2 text-sm font-medium text-ink-500 ' +
  'transition-colors duration-200 hover:text-ink-900 ' +
  'after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 ' +
  'after:origin-center after:scale-x-0 after:rounded-full after:bg-brass-500 ' +
  'after:opacity-0 after:transition-all after:duration-300'

const ACTIVE =
  'text-ink-900 after:scale-x-100 after:opacity-100'

export function AdminNav() {
  const pending = useQuery({
    queryKey: qk.users.list({ status: UserStatus.PENDING, limit: 1 }),
    queryFn: () => usersApi.list({ status: UserStatus.PENDING, limit: 1 }),
    refetchInterval: 60_000,
  });

  const count = pending.data?.total ?? 0;

  return (
    <div className="mb-7 border-b border-ink-100">
      <nav className="flex gap-1">
        <Link
          to="/admin"
          activeOptions={{ 
            exact: true,
            includeSearch: false,
          }}
          className={`${LINK} inline-flex items-center gap-2`}
          activeProps={{ className: `${LINK} ${ACTIVE} inline-flex items-center gap-2` }}
        >
          Registrations
          {count > 0 && (
            <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brass-500 px-1 text-[11px] font-semibold tabular-nums text-ink-950">
              {count}
            </span>
          )}
        </Link>

        <Link to="/admin/exports" className={LINK} activeProps={{ className: `${LINK} ${ACTIVE}` }}>
          Data export
        </Link>
      </nav>
    </div>
  );
}