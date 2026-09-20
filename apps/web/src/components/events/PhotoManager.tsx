import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventsApi, type PhotoView } from '../../api/events';
import { qk } from '../../api/query-keys';
import { ApiError } from '../../api/http';
import { cn } from '../../lib/format';
import { eventPhotoUrl } from '../../lib/media';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { Badge } from '../ui/Badge';
import { Skeleton } from '../ui/Spinner';
import { EmptyState } from '../ui/States';

const MAX_PHOTOS = 10;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function PhotoManager({ eventId }: { eventId: string }) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const photos = useQuery({
    queryKey: qk.events.photos(eventId),
    queryFn: () => eventsApi.photos(eventId),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: qk.events.photos(eventId) });
    void queryClient.invalidateQueries({ queryKey: qk.events.all });
  };

  const upload = useMutation({
    mutationFn: (file: File) => eventsApi.uploadPhoto(eventId, file),
    onSuccess: refresh,
  });

  const setCover = useMutation({
    mutationFn: (photoId: string) => eventsApi.setCoverPhoto(eventId, photoId),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (photoId: string) => eventsApi.deletePhoto(eventId, photoId),
    onSuccess: refresh,
  });

  const list = photos.data ?? [];
  const full = list.length >= MAX_PHOTOS;

  const accept = (file: File | undefined) => {
    setLocalError(null);
    if (!file) return;

    if (!ACCEPTED.includes(file.type)) {
      setLocalError('Only JPEG, PNG, WebP or GIF images are accepted.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`);
      return;
    }
    upload.mutate(file);
  };

  return (
    <div className="space-y-5">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!full) accept(event.dataTransfer.files[0]);
        }}
        className={cn(
          'rounded-xl border-2 border-dashed px-6 py-9 text-center transition-all duration-200',
          full
            ? 'border-ink-100 bg-paper-100'
            : dragging
              ? 'border-brass-500 bg-brass-50'
              : 'border-ink-200 bg-white hover:border-ink-300',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(',')}
          className="sr-only"
          onChange={(event) => {
            accept(event.target.files?.[0]);
            event.target.value = '';
          }}
        />

        {full ? (
          <p className="text-sm text-ink-500">
            This event has the maximum of {MAX_PHOTOS} photos. Delete one to add another.
          </p>
        ) : (
          <>
            <p className="text-sm font-medium text-ink-800">
              Drop an image here, or choose a file
            </p>
            <p className="mt-1 text-xs text-ink-400">
              JPEG, PNG, WebP or GIF · up to 5 MB · {list.length}/{MAX_PHOTOS} used
            </p>
            <div className="mt-4">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={upload.isPending}
                onClick={() => inputRef.current?.click()}
              >
                {upload.isPending ? 'Uploading' : 'Choose file'}
              </Button>
            </div>
          </>
        )}
      </div>

      {(localError || upload.isError) && (
        <Alert tone="error">
          {localError ??
            (upload.error instanceof ApiError
              ? upload.error.message
              : 'The upload did not complete.')}
        </Alert>
      )}

      {photos.isPending ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="aspect-[4/3] rounded-lg" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          title="No photos yet"
          description="Events with a photograph stand out on the browse page. The first one you add becomes the cover."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {list.map((photo) => (
            <PhotoTile
              key={photo.id}
              eventId={eventId}
              photo={photo}
              busy={setCover.isPending || remove.isPending}
              onSetCover={() => setCover.mutate(photo.id)}
              onDelete={() => remove.mutate(photo.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PhotoTile({
  eventId,
  photo,
  busy,
  onSetCover,
  onDelete,
}: {
  eventId: string;
  photo: PhotoView;
  busy: boolean;
  onSetCover: () => void;
  onDelete: () => void;
}) {
  const src = eventPhotoUrl(eventId, photo.filename) ?? '';

  return (
    <figure className="group relative overflow-hidden rounded-lg bg-paper-200 ring-1 ring-ink-100">
      <div
        className="aspect-[4/3] w-full"
        style={{
          backgroundImage:
            'linear-gradient(45deg, #e8ebf2 25%, transparent 25%, transparent 75%, #e8ebf2 75%),' +
            'linear-gradient(45deg, #e8ebf2 25%, transparent 25%, transparent 75%, #e8ebf2 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 8px 8px',
        }}
      >
        <img
          src={src}
          alt={photo.originalName}
          loading="lazy"
          className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      {photo.isCover && (
        <div className="absolute left-2.5 top-2.5">
          <Badge tone="brass">Cover</Badge>
        </div>
      )}

      <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-ink-950/85 to-transparent p-2.5 pt-8 opacity-0 transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100">
        {!photo.isCover ? (
          <button
            type="button"
            disabled={busy}
            onClick={onSetCover}
            className="rounded-md bg-white/90 px-2 py-1 text-[11px] font-medium text-ink-800 transition-colors hover:bg-white disabled:opacity-50"
          >
            Make cover
          </button>
        ) : (
          <span className="truncate text-[11px] text-white/70">{photo.originalName}</span>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onDelete}
          aria-label={`Delete ${photo.originalName}`}
          className="rounded-md bg-flag-600/90 px-2 py-1 text-[11px] font-medium text-white transition-colors hover:bg-flag-600 disabled:opacity-50"
        >
          Delete
        </button>
      </figcaption>
    </figure>
  );
}