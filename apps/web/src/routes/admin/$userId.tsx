import { useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole, UserStatus } from '@tedi/shared';
import { usersApi } from '../../api/users';
import { qk } from '../../api/query-keys';
import { requireAdmin } from '../../lib/guards';
import { ApiError } from '../../api/http';
import { formatDateTime } from '../../lib/format';
import { AdminNav } from '../../components/admin/AdminNav';
import { Badge, UserStatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorState } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Spinner';

export const Route = createFileRoute('/admin/$userId')({
  beforeLoad: ({ context, location }) => requireAdmin(context.auth, location.href),
  component: AdminUserDetailPage,
});

function AdminUserDetailPage() {
  const { userId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);

  const user = useQuery({
    queryKey: qk.users.detail(userId),
    queryFn: () => usersApi.detail(userId),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.users.all });

  const approve = useMutation({
    mutationFn: () => usersApi.approve(userId),
    onSuccess: () => void refresh(),
  });

  const reject = useMutation({
    mutationFn: (reason: string) => usersApi.reject(userId, reason),
    onSuccess: () => {
      setRejecting(false);
      void refresh();
    },
  });

  if (user.isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (user.isError) {
    return <ErrorState error={user.error} onRetry={() => void user.refetch()} />;
  }

  const data = user.data;
  const pending = data.status === UserStatus.PENDING;
  const isAdmin = data.role === UserRole.ADMIN;

  const mutationError = (mutation: { isError: boolean; error: unknown }) =>
    mutation.isError
      ? mutation.error instanceof ApiError
        ? mutation.error.message
        : 'That action could not be completed.'
      : null;

  return (
    <div>
      <AdminNav />

      <nav className="mb-5 flex items-center gap-2 text-[13px] text-ink-400">
        <Link to="/admin" className="transition-colors hover:text-ink-700">
          Registrations
        </Link>
        <span aria-hidden>/</span>
        <span className="text-ink-600">{data.username}</span>
      </nav>

      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div className="flex gap-4">
          <span
            className="flex h-14 w-14 items-center justify-center rounded-full bg-ink-100 font-display text-lg font-bold text-ink-600"
            aria-hidden
          >
            {data.firstName[0]}
            {data.lastName[0]}
          </span>
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <UserStatusBadge status={data.status} />
              {isAdmin && <Badge tone="info">Administrator</Badge>}
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              {data.firstName} {data.lastName}
            </h1>
            <p className="code mt-1 text-ink-400">{data.username}</p>
          </div>
        </div>

        {pending && (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => setRejecting(true)}
              className="text-flag-600 ring-flag-600/30 hover:bg-flag-50 hover:ring-flag-600/50"
            >
              Reject
            </Button>
            <Button loading={approve.isPending} onClick={() => approve.mutate()}>
              Approve registration
            </Button>
          </div>
        )}
      </div>

      {mutationError(approve) && (
        <div className="mb-6">
          <Alert tone="error">{mutationError(approve)}</Alert>
        </div>
      )}

      {data.status === UserStatus.REJECTED && (
        <div className="mb-6">
          <Alert tone="error" title="Registration rejected">
            {data.rejectionReason ?? 'No reason was recorded.'}
            {data.reviewedAt && (
              <span className="mt-1 block text-xs opacity-70">
                Decided {formatDateTime(data.reviewedAt)}
              </span>
            )}
          </Alert>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="space-y-5">
          <Card>
            <CardHeader eyebrow="Spec §2" title="Registration details" />
            <CardBody>
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <Fact label="Email">{data.email}</Fact>
                <Fact label="Phone">{data.phone}</Fact>
                <Fact label="Tax number (ΑΦΜ)">
                  <span className="code text-ink-800">{data.taxId}</span>
                </Fact>
                <Fact label="Role">{isAdmin ? 'Administrator' : 'Registered user'}</Fact>
                <Fact label="Address">{data.address}</Fact>
                <Fact label="Postal code">{data.postalCode ?? '—'}</Fact>
                <Fact label="City">{data.city}</Fact>
                <Fact label="Country">{data.country}</Fact>
                <Fact label="Coordinates">
                  {data.latitude !== null && data.longitude !== null ? (
                    <span className="code text-ink-800">
                      {data.latitude.toFixed(5)}, {data.longitude.toFixed(5)}
                    </span>
                  ) : (
                    '—'
                  )}
                </Fact>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader eyebrow="Audit" title="Account history" />
            <CardBody>
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <Fact label="Applied">{formatDateTime(data.createdAt)}</Fact>
                <Fact label="Reviewed">
                  {data.reviewedAt ? formatDateTime(data.reviewedAt) : 'Not yet reviewed'}
                </Fact>
                <Fact label="Last signed in">
                  {data.lastLoginAt ? formatDateTime(data.lastLoginAt) : 'Never'}
                </Fact>
              </dl>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader eyebrow="Activity" title="On the platform" />
            <CardBody className="space-y-4">
              <Metric label="Events organized" value={data.organizedEventCount} />
              <Metric label="Bookings made" value={data.bookingCount} />
            </CardBody>
          </Card>

          {pending && (
            <Alert tone="warning" title="Awaiting your decision">
              Until you approve this registration the account cannot sign in at all.
            </Alert>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        onConfirm={(reason) => reject.mutate(reason ?? '')}
        busy={reject.isPending}
        error={mutationError(reject)}
        title={`Reject ${data.username}?`}
        description="They will not be able to sign in. Your reason is shown to them when they try, so make it something they can act on."
        confirmLabel="Reject registration"
        tone="danger"
        reasonLabel="Reason for rejection"
        reasonPlaceholder="The tax number does not match the name provided."
      />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="code mb-1 text-ink-400">{label}</dt>
      <dd className="break-words text-[15px] text-ink-800">{children}</dd>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-[13px] text-ink-500">{label}</span>
      <span className="font-display text-2xl font-bold tabular-nums">{value}</span>
    </div>
  );
}