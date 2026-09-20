import { useEffect, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { UserRole, UserStatus, type AdminUser } from '@tedi/shared';
import { usersApi } from '../../api/users';
import { qk } from '../../api/query-keys';
import { requireAdmin } from '../../lib/guards';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { ApiError } from '../../api/http';
import { cn, formatDate } from '../../lib/format';
import { AdminNav } from '../../components/admin/AdminNav';
import { Badge, UserStatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, PageHeader } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Spinner';

const TABS = [
  { label: 'All', value: undefined },
  { label: 'Pending', value: UserStatus.PENDING },
  { label: 'Approved', value: UserStatus.APPROVED },
  { label: 'Rejected', value: UserStatus.REJECTED },  
] as const;

export const Route = createFileRoute('/admin/')({
  validateSearch: z.object({
    status: z.nativeEnum(UserStatus).optional().catch(UserStatus.PENDING),
    search: z.string().optional().catch(undefined),
    page: z.number().int().min(1).catch(1),
  }),
  beforeLoad: ({ context, location }) => requireAdmin(context.auth, location.href),
  component: AdminUsersPage,
});

function AdminUsersPage() {
  const params = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const limit = 15;

  const [rejecting, setRejecting] = useState<AdminUser | null>(null);

  const users = useQuery({
    queryKey: qk.users.list({ ...params, limit }),
    queryFn: () => usersApi.list({ ...params, limit }),
    placeholderData: keepPreviousData,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.users.all });

  const approve = useMutation({
    mutationFn: (id: string) => usersApi.approve(id),
    onSuccess: () => void refresh(),
  });

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => usersApi.reject(id, reason),
    onSuccess: () => {
      setRejecting(null);
      void refresh();
    },
  });

  return (
    <div>
      <PageHeader
        eyebrow="Administer"
        title="Registrations"
        description="Every new account waits here until you approve it. Nobody can sign in, book, or publish before that."
      />

      <AdminNav />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5">
          {TABS.map((tab) => {
            const active = params.status === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() =>
                  void navigate({ search: { status: tab.value, search: params.search, page: 1 } })
                }
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-[13px] font-medium ring-1 ring-inset transition-all duration-200',
                  active
                    ? 'bg-ink-900 text-paper-50 shadow-subtle ring-ink-900'
                    : 'bg-white text-ink-600 ring-ink-100 hover:text-ink-900 hover:ring-ink-300',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <UserSearch
          value={params.search ?? ''}
          onChange={(value) =>
            void navigate({
              search: (previous) => ({ ...previous, search: value || undefined, page: 1 }),
              replace: true,
            })
          }
        />
      </div>

      {users.isError ? (
        <ErrorState error={users.error} onRetry={() => void users.refetch()} />
      ) : users.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : users.data.items.length === 0 ? (
        <EmptyState
          title={params.search ? 'Nobody matches that search' : 'Nothing to review'}
          description={
            params.status === UserStatus.PENDING
              ? 'Every registration has been dealt with.'
              : 'Try another tab or clear the search.'
          }
        />
      ) : (
        <>
          <div
            className={cn(
              'space-y-2 transition-opacity duration-200',
              users.isFetching ? 'opacity-60' : 'opacity-100',
            )}
          >
            {users.data.items.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                approving={approve.isPending && approve.variables === user.id}
                onApprove={() => approve.mutate(user.id)}
                onReject={() => setRejecting(user)}
              />
            ))}
          </div>

          <Pagination
            page={users.data.page}
            totalPages={users.data.totalPages}
            total={users.data.total}
            limit={users.data.limit}
            onPageChange={(page) => void navigate({ search: (p) => ({ ...p, page }) })}
          />
        </>
      )}

      <ConfirmDialog
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) =>
          rejecting && reject.mutate({ id: rejecting.id, reason: reason ?? '' })
        }
        busy={reject.isPending}
        error={
          reject.isError
            ? reject.error instanceof ApiError
              ? reject.error.message
              : 'The rejection could not be saved.'
            : null
        }
        title={`Reject ${rejecting?.username ?? ''}?`}
        description="They will not be able to sign in. Your reason is shown to them when they try, so make it something they can act on."
        confirmLabel="Reject registration"
        tone="danger"
        reasonLabel="Reason for rejection"
        reasonPlaceholder="The tax number does not match the name provided."
      />
    </div>
  );
}

// User row
function UserRow({
  user,
  approving,
  onApprove,
  onReject,
}: {
  user: AdminUser;
  approving: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const pending = user.status === UserStatus.PENDING;

  return (
    <div
      className={cn(
        'rounded-xl bg-white p-4 shadow-subtle ring-1 transition-all duration-200',
        pending ? 'ring-brass-200' : 'ring-ink-100/70',
        'hover:shadow-raised',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3.5">
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold',
              pending ? 'bg-brass-100 text-brass-700' : 'bg-ink-100 text-ink-600',
            )}
            aria-hidden
          >
            {user.firstName[0]}
            {user.lastName[0]}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/admin/$userId"
                params={{ userId: user.id }}
                className="font-display text-[15px] font-semibold text-ink-900 underline-offset-4 hover:underline"
              >
                {user.firstName} {user.lastName}
              </Link>
              <UserStatusBadge status={user.status} />
              {user.role === UserRole.ADMIN && <Badge tone="info">Administrator</Badge>}
            </div>

            <p className="mt-0.5 truncate text-[13px] text-ink-500">
              <span className="code text-ink-400">{user.username}</span> · {user.email} ·{' '}
              {user.city}
            </p>

            <p className="mt-1 text-xs text-ink-400">
              Applied {formatDate(user.createdAt)}
              {user.organizedEventCount > 0 && ` · ${user.organizedEventCount} events`}
              {user.bookingCount > 0 && ` · ${user.bookingCount} bookings`}
            </p>
          </div>
        </div>

        {pending && (
          <div className="flex shrink-0 gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={onReject}
              className="text-flag-600 ring-flag-600/30 hover:bg-flag-50 hover:ring-flag-600/50"
            >
              Reject
            </Button>
            <Button size="sm" loading={approving} onClick={onApprove}>
              Approve
            </Button>
          </div>
        )}
      </div>

      {user.status === UserStatus.REJECTED && user.rejectionReason && (
        <p className="mt-3 rounded-lg bg-flag-50 px-3 py-2 text-[13px] text-flag-700">
          Rejected: {user.rejectionReason}
        </p>
      )}
    </div>
  );
}

// Debounced search
function UserSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const debounced = useDebouncedValue(text, 350);

  useEffect(() => {
    if (debounced !== value) onChange(debounced);
  }, [debounced]);

  useEffect(() => {
    setText((current) => (current === value ? current : value));
  }, [value]);

  return (
    <div className="relative sm:w-72">
      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-300">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
        </svg>
      </span>
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Name, username or email"
        aria-label="Search users"
        className="h-10 w-full rounded-lg border-0 bg-white pl-10 pr-3.5 text-sm text-ink-900 shadow-subtle ring-1 ring-inset ring-ink-100 transition-shadow placeholder:text-ink-300 hover:ring-ink-200 focus:ring-2 focus:ring-inset focus:ring-brass-500"
      />
    </div>
  );
}