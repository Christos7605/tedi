import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api/admin';
import { qk } from '../../api/query-keys';
import { requireAdmin } from '../../lib/guards';
import { ApiError } from '../../api/http';
import { cn } from '../../lib/format';
import { AdminNav } from '../../components/admin/AdminNav';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { PageHeader } from '../../components/ui/States';

type Format = 'xml' | 'json' | 'dtd';

export const Route = createFileRoute('/admin/exports')({
  beforeLoad: ({ context, location }) => requireAdmin(context.auth, location.href),
  component: AdminExportsPage,
});

function AdminExportsPage() {
  const queryClient = useQueryClient();
  const [downloaded, setDownloaded] = useState<Format | null>(null);
  const [error, setError] = useState<string | null>(null);

  const download = useMutation({
    mutationFn: async (format: Format) => {
      if (format === 'xml') await adminApi.downloadEventsXml();
      else if (format === 'json') await adminApi.downloadEventsJson();
      else await adminApi.downloadDtd();
      return format;
    },
    onSuccess: (format) => {
      setError(null);
      setDownloaded(format);
      setTimeout(() => setDownloaded(null), 4000);
    },
    onError: (cause) =>
      setError(cause instanceof ApiError ? cause.message : 'The export could not be produced.'),
  });

  const completeExpired = useMutation({
    mutationFn: () => adminApi.completeExpiredEvents(),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: qk.events.all }),
  });

  const pending = (format: Format) => download.isPending && download.variables === format;

  return (
    <div>
      <PageHeader
        eyebrow="Administer"
        title="Data export"
        description="Export every event created on the platform, in XML or JSON form."
      />

      <AdminNav />

      {error && (
        <div className="mb-5">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      {downloaded && (
        <div className="mb-5">
          <Alert tone="success">
            events.{downloaded} downloaded. Check your browser's downloads folder.
          </Alert>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <ExportCard
          eyebrow="Primary"
          title="XML"
          filename="events.xml"
          description="Conforms element-for-element to the DTD in section 7. Element order follows the declared content model, which a generic serializer would not respect."
          accent
          loading={pending('xml')}
          onDownload={() => download.mutate('xml')}
        />

        <ExportCard
          eyebrow="Equivalent"
          title="JSON"
          filename="events.json"
          description="The same tree with the same element names, so the two files can be read side by side. Attributes become ordinary properties."
          loading={pending('json')}
          onDownload={() => download.mutate('json')}
        />

        <ExportCard
          eyebrow="Schema"
          title="DTD"
          filename="events.dtd"
          description="The document type definition itself, so the exported XML can be validated without hunting for the schema."
          loading={pending('dtd')}
          onDownload={() => download.mutate('dtd')}
        />
      </div>

      <div className="mt-8">
        <Card>
          <CardHeader
            eyebrow="Verify"
            title="Validating the export"
            description="Worth doing once before submission."
          />
          <CardBody>
            <p className="mb-3 text-sm leading-relaxed text-ink-600">
              Download both <span className="code text-ink-800">events.xml</span> and{' '}
              <span className="code text-ink-800">events.dtd</span> into the same folder, then run:
            </p>
            <pre className="overflow-x-auto rounded-lg bg-ink-900 px-4 py-3 text-[13px] text-brass-200">
              <code>xmllint --noout --dtdvalid events.dtd events.xml</code>
            </pre>
            <p className="mt-3 text-xs text-ink-400">
              xmllint prints nothing when a document is valid. Any output is a conformance error.
            </p>
          </CardBody>
        </Card>
      </div>

      <div className="mt-5">
        <Card>
          <CardHeader
            eyebrow="Maintenance"
            title="Close finished events"
            description="Runs hourly on its own; this triggers it now."
          />
          <CardBody>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-xl text-sm leading-relaxed text-ink-600">
                Moves published events whose end time has passed into the COMPLETED state, so the
                export reports their real status rather than leaving last month's concerts on sale.
              </p>
              <Button
                variant="secondary"
                loading={completeExpired.isPending}
                onClick={() => completeExpired.mutate()}
              >
                Run now
              </Button>
            </div>

            {completeExpired.isSuccess && (
              <div className="mt-4">
                <Alert tone={completeExpired.data.completed > 0 ? 'success' : 'info'}>
                  {completeExpired.data.completed > 0
                    ? `${completeExpired.data.completed} event(s) marked as finished.`
                    : 'Nothing to close - every published event is still upcoming.'}
                </Alert>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function ExportCard({
  eyebrow,
  title,
  filename,
  description,
  accent = false,
  loading,
  onDownload,
}: {
  eyebrow: string;
  title: string;
  filename: string;
  description: string;
  accent?: boolean;
  loading: boolean;
  onDownload: () => void;
}) {
  return (
    <div
      className={cn(
        'flex h-full flex-col rounded-xl bg-white p-5 shadow-subtle ring-1 transition-all duration-300',
        'hover:-translate-y-0.5 hover:shadow-float',
        accent ? 'ring-brass-200' : 'ring-ink-100/70',
      )}
    >
      <p className="eyebrow mb-2">{eyebrow}</p>

      <div className="mb-3 flex items-baseline gap-2.5">
        <h2 className="font-display text-2xl font-bold">{title}</h2>
        <span className="code text-ink-400">{filename}</span>
      </div>

      <p className="mb-5 flex-1 text-[13px] leading-relaxed text-ink-500">{description}</p>

      <Button
        variant={accent ? 'primary' : 'secondary'}
        fullWidth
        loading={loading}
        onClick={onDownload}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0 4-4m-4 4-4-4" />
          <path strokeLinecap="round" d="M4 19h16" />
        </svg>
        {loading ? 'Preparing' : 'Download'}
      </Button>
    </div>
  );
}