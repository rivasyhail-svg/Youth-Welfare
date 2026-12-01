import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, HeartHandshake, Search, Sprout } from 'lucide-react';

const statuses = ['New', 'In Follow-up', 'Completed'] as const;
type Status = (typeof statuses)[number];
const samples: { id: string; topic: string; status: Status }[] = [
  { id: 'Demo 001', topic: 'Prayer request', status: 'New' },
  { id: 'Demo 002', topic: 'School check-in', status: 'In Follow-up' },
  { id: 'Demo 003', topic: 'Mentoring follow-up', status: 'Completed' },
];

export default function Index() {
  const [rows, setRows] = useState(samples);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Status | 'All'>('All');
  const visible = rows.filter(({ id, topic, status }) =>
    (filter === 'All' || status === filter) &&
    (id + ' ' + topic).toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#f5f7f2] text-[#17382c]">
      <header className="border-b border-[#dce6dc] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3 font-bold">
            <div className="rounded-xl bg-[#e4efe4] p-2"><Sprout aria-hidden="true" size={24} /></div>
            LifeGen Youth Welfare
          </div>
          <Link to="/check-in" className="rounded-lg bg-[#24543f] px-4 py-2 font-semibold text-white hover:bg-[#17382c]">
            Open Youth Check-in
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-7 px-5 py-8 sm:px-8">
        <section className="rounded-3xl bg-[#17382c] p-7 text-white sm:p-12">
          <HeartHandshake aria-hidden="true" className="mb-5 text-[#c4e1b4]" size={32} />
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">LifeGen Youth Welfare</h1>
          <p className="mt-4 max-w-xl leading-relaxed text-[#e0eee1]">
            Check in with your LifeGen leaders for prayer, mentoring, or support with school and everyday life.
          </p>
        </section>
        <section aria-labelledby="dashboard-title" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="dashboard-title" className="flex items-center gap-2 text-2xl font-bold"><ClipboardList aria-hidden="true" /> Follow-up dashboard</h2>
            <span className="rounded-full bg-[#e4efe4] px-3 py-1 text-sm font-semibold">Demo data</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {statuses.map(status => (
              <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(filter === status ? 'All' : status)}
                className="rounded-2xl border border-[#dce6dc] bg-white p-5 text-left hover:bg-[#eff6ec] aria-pressed:border-[#24543f] aria-pressed:bg-[#e4efe4]">
                <span className="block font-semibold">{status}</span>
                <span className="mt-2 block text-3xl font-bold">{rows.filter(row => row.status === status).length}</span>
              </button>
            ))}
          </div>
          <div className="rounded-2xl border border-[#dce6dc] bg-white p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-bold">Check-ins</h3>
              <label className="flex items-center gap-2 rounded-lg border border-[#dce6dc] px-3 py-2">
                <Search aria-hidden="true" size={18} />
                <input aria-label="Search check-ins" placeholder="Search check-ins" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 bg-transparent" />
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[390px] text-left">
                <thead className="bg-[#f5f7f2]"><tr><th scope="col" className="p-3">Reference</th><th scope="col" className="p-3">Topic</th><th scope="col" className="p-3">Status</th></tr></thead>
                <tbody>
                  {visible.map(row => (
                    <tr key={row.id} className="border-b border-[#e4efe4]">
                      <td className="p-3 font-semibold">{row.id}</td><td className="p-3">{row.topic}</td>
                      <td className="p-3">
                        <select aria-label={row.id + ' status'} value={row.status} className="rounded-lg border border-[#dce6dc] bg-white p-2"
                          onChange={event => {
                            const status = event.target.value as Status;
                            setRows(current => current.map(item => item.id === row.id ? { ...item, status } : item));
                          }}>
                          {statuses.map(status => <option key={status}>{status}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && <tr><td colSpan={3} className="p-5 text-center">No matching check-ins.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
