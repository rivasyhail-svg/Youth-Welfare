import { leaderToast } from '@/lib/leader-toast';
import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Mail, MoreHorizontal, Plus, RefreshCw, Search, UsersRound, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';

type Account = { email: string; google: boolean; manual: boolean; enabled: boolean; last_sign_in: string | null };
const size = 7;
const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
const control = 'min-h-10 min-w-0 rounded-lg border border-violet-100 bg-white px-3 text-sm';
const displayDate = (account: Account) => account.last_sign_in ? date.format(new Date(account.last_sign_in)) : 'Never signed in';
const methodNames = (account: Account) => [account.google && 'Google', account.manual && 'Manual'].filter(Boolean).join(' and ');

export default function LeaderAccounts({ api, email, googleIcon, onChange, initialSearch = '' }: {
  api: string; email?: string; initialSearch?: string; googleIcon: string; onChange?: () => void;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [query, setQuery] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch.toLowerCase());
  const [method, setMethod] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState<'email' | 'signin'>('email');
  const [descending, setDescending] = useState(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [create, setCreate] = useState(false);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [details, setDetails] = useState<Account | null>(null);
  const endpoint = api + '?action=accounts';

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(query.trim().toLowerCase()); setPage(1); }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: 'no-store', signal: controller.signal }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (!controller.signal.aborted) setAccounts(result.accounts);
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(error.message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, revision]);

  function refresh() {
    setLoadError('');
    setLoading(true);
    setRevision(value => value + 1);
  }

  async function changeAccount(verb: 'POST' | 'PATCH', body: object, success: string) {
    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: verb, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      leaderToast.success(success);
      refresh();
      onChange?.();
      return true;
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Could not update the account.';
      if (verb === 'POST') setFormError(text);
      else leaderToast.error(text);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = form.get('password');
    if (password !== form.get('confirmation')) { setFormError('Passwords do not match.'); return; }
    setFormError('');
    if (await changeAccount('POST', { email: form.get('email'), password }, 'Manual account created.')) setCreate(false);
  }

  function sortBy(column: typeof sort) {
    setDescending(sort === column ? !descending : column === 'signin');
    setSort(column);
    setPage(1);
  }

  const visible = accounts.filter(account => account.email.includes(search)
    && (method === 'all' || (method === 'google' ? account.google : account.manual))
    && (status === 'all' || account.enabled === (status === 'enabled')))
    .sort((a, b) => {
      if (sort === 'signin' && Boolean(a.last_sign_in) !== Boolean(b.last_sign_in)) return a.last_sign_in ? -1 : 1;
      const result = sort === 'email' ? a.email.localeCompare(b.email)
        : (a.last_sign_in ?? '').localeCompare(b.last_sign_in ?? '');
      return (descending ? -result : result) || a.email.localeCompare(b.email);
    });
  const pages = Math.max(1, Math.ceil(visible.length / size));
  const current = Math.min(page, pages);
  const offset = (current - 1) * size;
  const cards = [
    { title: 'Total Accounts', value: accounts.length, icon: <UsersRound size={25} />, tone: 'bg-[#f0e8fc] text-violet-800', method: 'all', status: 'all' },
    { title: 'Google Accounts', value: accounts.filter(a => a.google).length, icon: <img src={googleIcon} alt="" className="size-6" />, tone: 'bg-[#e8f1fc] text-blue-800', method: 'google', status: 'all' },
    { title: 'Manual Accounts', value: accounts.filter(a => a.manual).length, icon: <Mail size={25} />, tone: 'bg-[#e7f8ef] text-emerald-800', method: 'manual', status: 'all' },
    { title: 'Disabled Accounts', value: accounts.filter(a => !a.enabled).length, icon: <EyeOff size={25} />, tone: 'bg-[#f1f2f6] text-slate-700', method: 'all', status: 'disabled' },
  ];

  return <>
    <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/80 p-2 shadow-sm xl:grid-cols-4">
      {cards.map(card => <button key={card.title} type="button" onClick={() => {
        setQuery(''); setSearch(''); setMethod(card.method); setStatus(card.status); setPage(1);
      }} className={`flex min-w-0 flex-wrap items-center gap-3 rounded-xl p-3 text-left transition hover:brightness-95 sm:p-4 ${card.tone}`}>
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/50">{card.icon}</span>
        <span className="text-xs font-bold sm:text-sm">{card.title}<strong className="block text-2xl leading-tight text-slate-950 sm:text-3xl">{loading && !accounts.length || loadError && !accounts.length ? '—' : card.value}</strong></span>
      </button>)}
    </div>
    <section className="submission-card min-w-0 space-y-4 p-4 sm:p-5" aria-labelledby="system-accounts" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="system-accounts" className="flex items-center gap-2 text-xl font-bold"><UsersRound className="text-violet-700" size={23} aria-hidden="true" /> User Accounts</h3>
        <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-700 px-4 text-sm font-semibold text-white hover:bg-violet-800"
          onClick={() => { setFormError(''); setShowPassword(false); setCreate(true); }}><Plus size={17} aria-hidden="true" /> Create Manual Account</button>
      </div>
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className={`col-span-2 flex items-center gap-2 xl:col-span-1 ${control}`}>
          <Search size={17} aria-hidden="true" />
          <input className="min-w-0 flex-1 bg-transparent py-2" type="search" aria-label="Search by email" placeholder="Search by email..." value={query} onChange={e => setQuery(e.target.value)} />
          {query && <button type="button" aria-label="Clear search" onClick={() => { setQuery(''); setSearch(''); setPage(1); }}><X size={16} /></button>}
        </div>
        <select className={control} aria-label="Sign-in method" value={method} onChange={e => { setMethod(e.target.value); setPage(1); }}>
          <option value="all">All Sign-in Methods</option><option value="google">Google</option><option value="manual">Manual</option>
        </select>
        <select className={control} aria-label="Account status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
          <option value="all">All Statuses</option><option value="enabled">Enabled</option><option value="disabled">Disabled</option>
        </select>
        <button type="button" className={`inline-flex items-center gap-2 ${control}`} disabled={loading || busy} onClick={refresh}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
      </div>
      {loadError && <p role="alert" className="text-sm text-rose-800">{loadError}</p>}
      <div className="overflow-x-auto rounded-lg border border-violet-100">
        <table className="w-full min-w-[650px] table-fixed text-sm">
          <thead className="bg-violet-50 text-left"><tr>
            <th scope="col" className="w-[33%] px-3 py-3" aria-sort={sort === 'email' ? descending ? 'descending' : 'ascending' : 'none'}><button type="button" onClick={() => sortBy('email')}>Email {sort === 'email' && (descending ? '↓' : '↑')}</button></th>
            <th scope="col" className="w-[22%] px-3 py-3">Sign-in Method</th>
            <th scope="col" className="w-[12%] px-2 py-3 text-center">Status</th>
            <th scope="col" className="w-[24%] px-3 py-3" aria-sort={sort === 'signin' ? descending ? 'descending' : 'ascending' : 'none'}><button type="button" onClick={() => sortBy('signin')}>Last Sign In {sort === 'signin' && (descending ? '↓' : '↑')}</button></th>
            <th scope="col" className="w-[9%] px-2 py-3 text-center">Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-violet-100">
            {visible.slice(offset, offset + size).map(account => <tr key={account.email} className="h-[50px] hover:bg-violet-50/50">
              <td className="truncate px-3 font-medium" title={account.email}>{account.email}</td>
              <td className="px-3"><span className="flex flex-wrap gap-1">
                {account.google && <span className="inline-flex items-center gap-1.5 rounded-full border bg-white px-2 py-0.5"><img src={googleIcon} alt="" className="size-4" /> Google</span>}
                {account.manual && <span className="inline-flex items-center gap-1.5 rounded-full border bg-white px-2 py-0.5"><Mail size={15} aria-hidden="true" /> Manual</span>}
              </span></td>
              <td className="px-2 text-center"><Switch checked={account.enabled} disabled={loading || busy || Boolean(loadError) || account.email === email}
                aria-label={`Portal access for ${account.email}`} title={account.email === email ? 'Superadmin account' : undefined}
                className="data-[state=checked]:bg-violet-700 data-[state=unchecked]:bg-slate-400"
                onCheckedChange={enabled => void changeAccount('PATCH', { email: account.email, enabled }, enabled ? 'Account access enabled.' : 'Account access disabled.')} /></td>
              <td className="whitespace-nowrap px-3">{displayDate(account)}</td>
              <td className="text-center"><DropdownMenu>
                <DropdownMenuTrigger asChild><button type="button" className="inline-grid size-9 place-items-center rounded hover:bg-violet-100" aria-label={`Actions for ${account.email}`}><MoreHorizontal size={18} /></button></DropdownMenuTrigger>
                <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => setDetails(account)}>View account details</DropdownMenuItem></DropdownMenuContent>
              </DropdownMenu></td>
            </tr>)}
            {!visible.length && <tr><td colSpan={5} className="p-5 text-center text-slate-600">{loading ? 'Loading accounts…' : loadError ? 'Accounts unavailable.' : 'No matching accounts.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>{visible.length ? `Showing ${offset + 1}–${Math.min(offset + size, visible.length)} of ${visible.length} accounts` : 'Showing 0 accounts'}</p>
        <div className="flex gap-1">
          <button type="button" className={control} aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={16} /></button>
          {[...new Set([1, Math.max(1, current - 1), current, Math.min(pages, current + 1), pages])].sort((a, b) => a - b).map(number =>
            <button type="button" key={number} aria-current={current === number ? 'page' : undefined} className={`${control} aria-[current=page]:bg-violet-700 aria-[current=page]:text-white`} onClick={() => setPage(number)}>{number}</button>)}
          <button type="button" className={control} aria-label="Next page" disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={16} /></button>
        </div>
      </div>
    </section>
    <Dialog open={create} onOpenChange={open => { if (!busy) setCreate(open); }}>
      <DialogContent><DialogTitle>Create Manual Account</DialogTitle><DialogDescription>Set sign-in credentials for a leader.</DialogDescription>
        <form className="grid gap-3" onSubmit={submit}>
          <label className="grid gap-1 text-sm">Email<input className={control} name="email" type="email" maxLength={254} required /></label>
          <label className="grid gap-1 text-sm">Password<input className={control} name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={12} maxLength={128} required /></label>
          <label className="grid gap-1 text-sm">Confirm password<input className={control} name="confirmation" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={12} maxLength={128} required /></label>
          <button type="button" className="inline-flex items-center gap-2 text-sm text-violet-700" onClick={() => setShowPassword(value => !value)}><Eye size={16} /> {showPassword ? 'Hide passwords' : 'Show passwords'}</button>
          {formError && <p role="alert" className="text-sm text-rose-800">{formError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={control} disabled={busy} onClick={() => setCreate(false)}>Cancel</button>
            <button type="submit" className={`${control} bg-violet-700 text-white`} disabled={busy}>{busy ? 'Creating…' : 'Create Account'}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(details)} onOpenChange={open => { if (!open) setDetails(null); }}>
      <DialogContent><DialogTitle>Account details</DialogTitle><DialogDescription className="break-all">{details?.email}</DialogDescription>
        {details && <dl className="space-y-2 text-sm"><div><dt className="font-semibold">Sign-in Method</dt><dd>{methodNames(details)}</dd></div><div><dt className="font-semibold">Last Sign In</dt><dd>{displayDate(details)}</dd></div></dl>}
      </DialogContent>
    </Dialog>
  </>;
}
