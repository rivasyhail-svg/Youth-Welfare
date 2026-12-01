import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { sections } from '@/lib/check-in-fields';

const statuses = ['New', 'In Follow-up', 'Completed'] as const;
type Status = typeof statuses[number];
type CheckIn = {
  id: string;
  submitted_at: string;
  answers: Record<string, string[]>;
  status: Status;
  assigned_to: string;
  follow_up_on: string | null;
  updated_at: string | null;
};
const input = 'w-full rounded-lg border border-[#bacbc1] bg-white px-3 py-2';
const button = 'inline-block rounded-lg bg-[#24543f] px-4 py-2 font-semibold text-white disabled:opacity-50';
const api = '/api/leaders';

export default function Leaders() {
  const [params] = useSearchParams();
  const [rows, setRows] = useState<CheckIn[] | null>(null);
  const [message, setMessage] = useState('');
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [limited, setLimited] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState<CheckIn | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(signal?: AbortSignal) {
    setMessage('');
    try {
      const response = await fetch(api, { signal, cache: 'no-store' });
      const result = await response.json();
      if (response.status === 401) {
        setRows(null);
        setRequiresLogin(true);
        return;
      }
      if (!response.ok) throw new Error(result.error);
      setRequiresLogin(false);
      setRows(result.rows);
      setLimited(result.limited);
    } catch (error) {
      if (!signal?.aborted) setMessage(error instanceof Error ? error.message : 'Could not load submissions.');
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const form = new FormData(event.currentTarget);
    const status = String(form.get('status')) as Status;
    const assignedTo = String(form.get('assignedTo') ?? '').trim();
    const followUpOn = String(form.get('followUpOn') ?? '') || null;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(api, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selected.id, status, assignedTo, followUpOn, updatedAt: selected.updated_at }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      const updated = { ...selected, status, assigned_to: assignedTo, follow_up_on: followUpOn, updated_at: result.updatedAt };
      setRows(current => current?.map(row => row.id === updated.id ? updated : row) ?? null);
      setSelected(null);
      setMessage('Follow-up saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save follow-up.');
    } finally {
      setBusy(false);
    }
  }

  const visible = rows?.filter(row => (filter === 'All' || row.status === filter) &&
    [row.answers.name?.[0], row.assigned_to, row.id].some(value => value?.toLowerCase().includes(search.trim().toLowerCase())));

  return (
    <main className="min-h-screen bg-[#f5f7f2] px-4 py-8 text-[#17382c] sm:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <Link to="/" className="inline-flex items-center gap-2 font-semibold hover:underline"><img src="/lifegen-youth-welfare.png" alt="" width={52} height={52} className="h-12 w-12 shrink-0 object-contain" /> LifeGen Youth Welfare</Link>
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#17382c] p-7 text-white">
          <h1 className="text-3xl font-bold">Leader dashboard</h1>
          {rows && <button type="button" disabled={busy} className="rounded-lg border border-white px-4 py-2" onClick={async () => {
            setBusy(true);
            try {
              const response = await fetch(api + '?action=logout', { method: 'POST' });
              if (!response.ok) throw new Error();
              setRows(null);
              setSelected(null);
              setMessage('');
              setRequiresLogin(true);
            } catch { setMessage('Could not sign out. Please try again.'); }
            finally { setBusy(false); }
          }}>Sign out</button>}
        </header>
        {message && <p role="status" className="rounded-xl bg-white p-4">{message}</p>}
        {requiresLogin && <section className="space-y-4 rounded-2xl bg-white p-6">
          <p>Sign in with an approved welfare leader account.</p>
          {params.has('error') && <p role="alert">{params.get('error') === 'access' ? 'This Google account has not been approved.' : 'Sign-in could not be completed. Please try again.'}</p>}
          <a className={button} href={api + '?action=login'}>Sign in with Google</a>
        </section>}
        {!rows && !requiresLogin && !message && <p role="status">Checking leader access…</p>}
        {rows && <section className="space-y-4 rounded-2xl bg-white p-5">
          <h2 className="text-xl font-bold">Submissions</h2>
          {limited && <p>Showing the 100 most recent submissions.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={input} aria-label="Search check-ins" placeholder="Search name, assignee, or reference" value={search} onChange={event => setSearch(event.target.value)} />
            <select className={input} aria-label="Filter by status" value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="All">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}
            </select>
          </div>
          <div className="divide-y">
            {visible?.map(row => <button type="button" key={row.id} onClick={() => { setSelected(row); setMessage(''); }}
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded px-2 py-3 text-left hover:bg-[#f5f7f2]">
              <span><strong className="block">{row.answers.name?.[0] || 'Check-in'}</strong>
                <span className="text-sm">{new Date(row.submitted_at).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila' })}{row.assigned_to && ' · ' + row.assigned_to}</span>
              </span>
              <span className="rounded-full bg-[#e4efe4] px-3 py-1 text-sm font-semibold">{row.status}</span>
            </button>)}
            {!visible?.length && <p className="py-3">No matching submissions.</p>}
          </div>
          <button className="font-semibold hover:underline" onClick={() => void load()}>Refresh submissions</button>
        </section>}
        {selected && <section key={selected.id} className="space-y-5 rounded-2xl bg-white p-5">
          <div className="flex justify-between gap-3">
            <h2 className="text-xl font-bold">Review check-in</h2>
            <button disabled={busy} type="button" onClick={() => setSelected(null)} className="font-semibold hover:underline">Close</button>
          </div>
          {sections.map(section => <div key={section.title}>
            <h3 className="mb-2 font-bold">{section.title}</h3>
            <dl className="grid gap-3 sm:grid-cols-2">
              {section.fields.map(field => <div key={field.name} className="rounded-lg bg-[#f5f7f2] p-3">
                <dt className="text-sm font-semibold">{field.label}</dt>
                <dd className="whitespace-pre-wrap break-words">{selected.answers[field.name]?.join(', ') || '—'}</dd>
              </div>)}
            </dl>
          </div>)}
          <form onSubmit={save} className="space-y-3 border-t pt-4">
            <h3 className="font-bold">Follow-up</h3>
            <label className="block">Assigned leader<input className={input} name="assignedTo" maxLength={150} defaultValue={selected.assigned_to} /></label>
            <label className="block">Follow-up date<input className={input} name="followUpOn" type="date" defaultValue={selected.follow_up_on ?? ''} /></label>
            <label className="block">Status<select className={input} name="status" defaultValue={selected.status}>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
            <button className={button} disabled={busy} type="submit">{busy ? 'Saving…' : 'Save follow-up'}</button>
          </form>
        </section>}
      </div>
    </main>
  );
}
