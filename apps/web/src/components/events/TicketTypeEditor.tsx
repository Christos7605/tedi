import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TicketTypeView } from '@tedi/shared';
import { ticketTypesApi } from '../../api/ticket-types';
import { qk } from '../../api/query-keys';
import { ApiError } from '../../api/http';
import { cn, formatPrice } from '../../lib/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Alert } from '../ui/Alert';
import { CodeChip } from '../ui/Badge';
import { Skeleton } from '../ui/Spinner';
import { CapacityMeter } from './CapacityMeter';

export function TicketTypeEditor({
  eventId,
  capacity,
  readOnly = false,
}: {
  eventId: string;
  capacity: number;
  readOnly?: boolean;
}) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const ticketTypes = useQuery({
    queryKey: qk.events.ticketTypes(eventId),
    queryFn: () => ticketTypesApi.list(eventId),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: qk.events.all });
  };

  const rows = ticketTypes.data ?? [];
  const allocated = rows.reduce((total, row) => total + row.quantity, 0);
  const sold = rows.reduce((total, row) => total + (row.quantity - row.available), 0);

  if (ticketTypes.isPending) {
    return (
      <div className="space-y-3">
        {[0, 1].map((index) => (
          <Skeleton key={index} className="h-20" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <CapacityMeter allocated={allocated} capacity={capacity} sold={sold} />

      <div className="space-y-3">
        {rows.map((row) =>
          editingId === row.id ? (
            <TicketRowForm
              key={row.id}
              eventId={eventId}
              existing={row}
              onDone={() => {
                setEditingId(null);
                refresh();
              }}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <TicketRow
              key={row.id}
              eventId={eventId}
              row={row}
              readOnly={readOnly}
              onlyRow={rows.length === 1}
              onEdit={() => setEditingId(row.id)}
              onChanged={refresh}
            />
          ),
        )}
      </div>

      {adding ? (
        <TicketRowForm
          eventId={eventId}
          onDone={() => {
            setAdding(false);
            refresh();
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        !readOnly && (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            Add a ticket type
          </Button>
        )
      )}
    </div>
  );
}

function TicketRow({
  eventId,
  row,
  readOnly,
  onlyRow,
  onEdit,
  onChanged,
}: {
  eventId: string;
  row: TicketTypeView;
  readOnly: boolean;
  onlyRow: boolean;
  onEdit: () => void;
  onChanged: () => void;
}) {
  const sold = row.quantity - row.available;

  const remove = useMutation({
    mutationFn: () => ticketTypesApi.remove(eventId, row.id),
    onSuccess: onChanged,
  });

  return (
    <div className="rounded-lg bg-white p-4 shadow-subtle ring-1 ring-ink-100/70 transition-shadow hover:shadow-raised">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <CodeChip>{row.code}</CodeChip>
            <h4 className="font-display text-[15px] font-semibold">{row.name}</h4>
          </div>
          <p className="text-[13px] text-ink-500">
            {formatPrice(row.price)} · {row.available} of {row.quantity} available
            {sold > 0 && <> · {sold} booked</>}
          </p>
        </div>

        {!readOnly && (
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={onEdit}>
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              loading={remove.isPending}
              disabled={sold > 0 || onlyRow}
              onClick={() => remove.mutate()}
              className="text-flag-600 hover:bg-flag-50"
            >
              Delete
            </Button>
          </div>
        )}
      </div>

      <div className="mt-3 h-1 overflow-hidden rounded-full bg-ink-100">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            row.available === 0 ? 'bg-flag-600' : sold > 0 ? 'bg-brass-500' : 'bg-ink-200',
          )}
          style={{ width: `${row.quantity > 0 ? (sold / row.quantity) * 100 : 0}%` }}
        />
      </div>

      {remove.isError && (
        <div className="mt-3">
          <Alert tone="error">
            {remove.error instanceof ApiError
              ? remove.error.message
              : 'That ticket type could not be deleted.'}
          </Alert>
        </div>
      )}
    </div>
  );
}

// Create / edit ticket row
function TicketRowForm({
  eventId,
  existing,
  onDone,
  onCancel,
}: {
  eventId: string;
  existing?: TicketTypeView;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [quantity, setQuantity] = useState(existing ? String(existing.quantity) : '');

  const sold = existing ? existing.quantity - existing.available : 0;

  const save = useMutation({
    mutationFn: () => {
      const payload = { name, price: Number(price), quantity: Number(quantity) };
      return existing
        ? ticketTypesApi.update(eventId, existing.id, payload)
        : ticketTypesApi.create(eventId, payload);
    },
    onSuccess: onDone,
  });

  const valid =
    name.trim().length > 0 &&
    price !== '' &&
    Number(price) >= 0 &&
    quantity !== '' &&
    Number(quantity) >= Math.max(1, sold);

  return (
    <div className="rounded-lg bg-brass-50/60 p-4 ring-1 ring-inset ring-brass-200">
      <div className="grid gap-3 sm:grid-cols-[1fr_120px_120px]">
        <Input
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="General Admission"
          required
        />
        <Input
          label="Price (€)"
          type="number"
          min={0}
          step="0.01"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          placeholder="0.00"
          required
        />
        <Input
          label="Quantity"
          type="number"
          min={Math.max(1, sold)}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          hint={sold > 0 ? `At least ${sold} (already booked)` : undefined}
          required
        />
      </div>

      {save.isError && (
        <div className="mt-3">
          <Alert tone="error">
            {save.error instanceof ApiError ? save.error.message : 'That change was rejected.'}
          </Alert>
        </div>
      )}

      <div className="mt-4 flex justify-end gap-2.5">
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={save.isPending}>
          Cancel
        </Button>
        <Button size="sm" loading={save.isPending} disabled={!valid} onClick={() => save.mutate()}>
          {existing ? 'Save changes' : 'Add ticket type'}
        </Button>
      </div>
    </div>
  );
}