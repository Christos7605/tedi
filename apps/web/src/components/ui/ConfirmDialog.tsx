import { useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Alert } from './Alert';
import { Input } from './Input';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'primary',
  busy = false,
  error,
  // When set, the action requires a typed reason (for example the event cancellation)
  reasonLabel,
  reasonPlaceholder,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason?: string) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  busy?: boolean;
  error?: string | null;
  reasonLabel?: string;
  reasonPlaceholder?: string;
}) {
  const [reason, setReason] = useState('');
  const reasonRequired = Boolean(reasonLabel);
  const reasonValid = !reasonRequired || reason.trim().length >= 3;

  return (
    <Modal
      open={open}
      busy={busy}
      onClose={() => {
        setReason('');
        onClose();
      }}
      title={title}
      description={description}
      footer={
        <div className="flex gap-2.5">
          <Button variant="secondary" fullWidth disabled={busy} onClick={onClose}>
            Go back
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            fullWidth
            loading={busy}
            disabled={!reasonValid}
            onClick={() => onConfirm(reasonRequired ? reason.trim() : undefined)}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {reasonLabel && (
        <Input
          label={reasonLabel}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={reasonPlaceholder}
          hint="At least 3 characters. Everyone holding a ticket receives this."
          required
        />
      )}
      {error && (
        <div className={reasonLabel ? 'mt-4' : ''}>
          <Alert tone="error">{error}</Alert>
        </div>
      )}
    </Modal>
  );
}