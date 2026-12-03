import { useEffect, useState } from 'react';

const fields = [
  ['status', 'Status'],
  ['assigned_to', 'Assigned leader'],
  ['follow_up_on', 'Follow-up date'],
] as const;

type History = {
  events: {
    id: string;
    changed_by: string;
    changed_at: string;
    changes: Partial<Record<typeof fields[number][0], { before: string | null; after: string | null }>>;
  }[];
  limited: boolean;
};

const dateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
});

export default function FollowUpHistory({ api, checkInId }: { api: string; checkInId: string }) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    async function load() {
      try {
        const query = new URLSearchParams({ action: 'history', id: checkInId });
        const response = await fetch(api + '?' + query, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error();
        const result: History = await response.json();
        if (!controller.signal.aborted) setHistory(result);
      } catch {
        if (!controller.signal.aborted) setError('Could not load follow-up history. Close and reopen this section to retry.');
      }
    }
    void load();
    return () => controller.abort();
  }, [api, checkInId, open]);

  return (
    <details className="review-card review-history"
      onToggle={event => {
        if (event.currentTarget.open) {
          setError('');
          setHistory(null);
        }
        setOpen(event.currentTarget.open);
      }}>
      <summary className="cursor-pointer text-sm font-bold">Follow-up History</summary>
      {open && (
        <div className="mt-2 space-y-2 text-sm">
          {error && <p role="alert">{error}</p>}
          {!history && !error && <p role="status">Loading follow-up history…</p>}
          {history?.limited && <p className="text-xs text-slate-600">Showing the latest 50 changes.</p>}
          {history?.events.length === 0 && <p>No follow-up changes recorded yet.</p>}
          {history && history.events.length > 0 && (
            <ol className="divide-y divide-violet-100">
              {history.events.map(event => (
                <li key={event.id} className="space-y-1 py-2">
                  <p className="break-words font-semibold">{event.changed_by}</p>
                  <time dateTime={event.changed_at} className="text-xs text-slate-600">{dateTime.format(new Date(event.changed_at))}</time>
                  <ul className="space-y-0.5">
                    {fields.map(([field, label]) => {
                      const change = event.changes[field];
                      return change && <li key={field} className="break-words text-xs">
                        <strong>{label}</strong> · {change.before || '—'} → {change.after || '—'}
                      </li>;
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </details>
  );
}
