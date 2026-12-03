import { useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';

type AuditEvent = { id: string; actor_email: string; event: string; reference: string | null; occurred_at: string };
const dateTime = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' });

export default function LeaderAudit({ api, ownActivity = false }: { api: string; ownActivity?: boolean }) {
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(api + '?action=audit', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        setEvents(result.events);
      })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [api, revision]);

  return <section className="submission-card space-y-3 p-4 sm:p-5" aria-labelledby="leader-audit">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 id="leader-audit" className="flex items-center gap-2 font-bold"><History size={19} className="text-violet-700" aria-hidden="true" /> Audit log</h3>
      <button type="button" className="submission-button" onClick={() => {
        setEvents(null);
        setError('');
        setRevision(value => value + 1);
      }}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
    </div>
    <p className="text-sm text-slate-600">{ownActivity ? 'Your latest 100 events' : 'Latest 100 events'} · Manila time</p>
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
    {!events && !error && <p role="status" className="text-sm text-slate-600">Loading audit log…</p>}
    {events?.length === 0 && <p className="text-sm text-slate-600">No audit events recorded yet.</p>}
    {Boolean(events?.length) && <ul className="divide-y divide-violet-100">
      {events?.map(event => <li key={event.id} className="grid gap-1 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="break-all">
          <strong>{event.event}</strong>
          <p className="text-slate-600">{event.actor_email}{event.reference && <> · {event.reference}</>}</p>
        </div>
        <time dateTime={event.occurred_at} className="text-slate-600">{dateTime.format(new Date(event.occurred_at))}</time>
      </li>)}
    </ul>}
  </section>;
}
