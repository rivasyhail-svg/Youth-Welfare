import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { downloadLeaderCsv, printLeaderReport, recordLeaderActivity } from '@/lib/leader-export';
import { sections } from '@/lib/check-in-fields';
import { ArrowLeft, ArrowDownUp, Archive, BarChart3, Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, ClipboardList, Clock, Download, FileText, House, GraduationCap, History, Layers, List, Menu, MoreHorizontal, Search, Send, LockKeyhole, LogOut, ChevronsLeft, ChevronsRight, RefreshCw, UserRound, X } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { leaderToast } from '@/lib/leader-toast';
import LeaderProfilePhoto from '@/components/LeaderProfilePhoto';
import LeaderAudit from '@/components/LeaderAudit';
import LeaderPasswordForm from '@/components/LeaderPasswordForm';
import LeaderAccounts from '@/components/LeaderAccounts';
import FollowUpHistory from '@/components/FollowUpHistory';
import { type AnalyticsSection } from '@/components/ResponsesSummary';
import type { SubmissionMetrics, SubmissionPoint } from '@/components/SubmissionCharts';
import '@/components/responses-summary-print.css';

const SubmissionCharts = lazy(() => import('@/components/SubmissionCharts'));

const ResponsesSummary = lazy(() => import('@/components/ResponsesSummary'));

const analyticsViews = ['Overview', 'Consent / Privacy', 'Educational Status', 'LCSOL Progress'] as const satisfies readonly AnalyticsSection[];

const statuses = ['New', 'In Follow-up', 'Completed'] as const;
const queues = [
  { value: 'all', label: 'All submissions', empty: 'No submissions yet.' },
  { value: 'unassigned', label: 'Unassigned', empty: 'No open submissions need an assigned leader.' },
  { value: 'today', label: 'Due Today', empty: 'No open follow-ups are due today.' },
  { value: 'overdue', label: 'Overdue', empty: 'No overdue follow-ups.' },
] as const;
type Queue = typeof queues[number]['value'];
type Status = typeof statuses[number];
type CheckIn = {
  id: string;
  submitted_at: string;
  answers: Record<string, string[]>;
  status: Status;
  assigned_to: string;
  follow_up_on: string | null;
  updated_at: string | null;
  overdue?: boolean;
};
const sexFilters = ['All', 'Female', 'Male', 'Not specified'] as const;
type SexFilter = typeof sexFilters[number];

function recordedSex(row: CheckIn): Exclude<SexFilter, 'All'> {
  const sex = row.answers.sex?.[0]?.trim().toLowerCase();
  if (sex === 'female') return 'Female';
  if (sex === 'male') return 'Male';
  return 'Not specified';
}

function SexIcon({ sex }: { sex: SexFilter }) {
  if (sex === 'All' || sex === 'Not specified') return <>{sex}</>;
  return <span role="img" aria-label={sex} title={sex} className="inline-block text-lg font-bold leading-none">
    {sex === 'Female' ? '♀' : '♂'}
  </span>;
}

const submissionDate = new Intl.DateTimeFormat('en-PH', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila',
});

const api = '/api/leaders';
const googleIcon = 'data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9Im5vIj8+CjwhLS0gQ29weXJpZ2h0IChjKSAyMDE2IEdvb2dsZSBJbmMuIEFsbCByaWdodHMgcmVzZXJ2ZWQuIC0tPgo8c3ZnIHdpZHRoPSIxMThweCIgaGVpZ2h0PSIxMjBweCIgdmlld0JveD0iMCAwIDExOCAxMjAiIHZlcnNpb249IjEuMSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB4bWxuczp4bGluaz0iaHR0cDovL3d3dy53My5vcmcvMTk5OS94bGluayI+CiAgICA8IS0tIEdlbmVyYXRvcjogU2tldGNoIDMuNiAoMjYzMDQpIC0gaHR0cDovL3d3dy5ib2hlbWlhbmNvZGluZy5jb20vc2tldGNoIC0tPgogICAgPHRpdGxlPmdvb2dsZV9idXR0bjwvdGl0bGU+CiAgICA8ZGVzYz5DcmVhdGVkIHdpdGggU2tldGNoLjwvZGVzYz4KICAgIDxkZWZzPjwvZGVmcz4KICAgIDxnIGlkPSJQYWdlLTEiIHN0cm9rZT0ibm9uZSIgc3Ryb2tlLXdpZHRoPSIxIiBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPgogICAgICAgIDxnIGlkPSJBcnRib2FyZC0xIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMzMyLjAwMDAwMCwgLTYzOS4wMDAwMDApIj4KICAgICAgICAgICAgPGcgaWQ9Imdvb2dsZV9idXR0biIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMzMyLjAwMDAwMCwgNjM5LjAwMDAwMCkiPgogICAgICAgICAgICAgICAgPGcgaWQ9ImxvZ29fZ29vZ2xlZ180OGRwIj4KICAgICAgICAgICAgICAgICAgICA8cGF0aCBkPSJNMTE3LjYsNjEuMzYzNjM2NCBDMTE3LjYsNTcuMTA5MDkwOSAxMTcuMjE4MTgyLDUzLjAxODE4MTggMTE2LjUwOTA5MSw0OS4wOTA5MDkxIEw2MCw0OS4wOTA5MDkxIEw2MCw3Mi4zIEw5Mi4yOTA5MDkxLDcyLjMgQzkwLjksNzkuOCA4Ni42NzI3MjczLDg2LjE1NDU0NTUgODAuMzE4MTgxOCw5MC40MDkwOTA5IEw4MC4zMTgxODE4LDEwNS40NjM2MzYgTDk5LjcwOTA5MDksMTA1LjQ2MzYzNiBDMTExLjA1NDU0NSw5NS4wMTgxODE4IDExNy42LDc5LjYzNjM2MzYgMTE3LjYsNjEuMzYzNjM2NCBMMTE3LjYsNjEuMzYzNjM2NCBaIiBpZD0iU2hhcGUiIGZpbGw9IiM0Mjg1RjQiPjwvcGF0aD4KICAgICAgICAgICAgICAgICAgICA8cGF0aCBkPSJNNjAsMTIwIEM3Ni4yLDEyMCA4OS43ODE4MTgyLDExNC42MjcyNzMgOTkuNzA5MDkwOSwxMDUuNDYzNjM2IEw4MC4zMTgxODE4LDkwLjQwOTA5MDkgQzc0Ljk0NTQ1NDUsOTQuMDA5MDkwOSA2OC4wNzI3MjczLDk2LjEzNjM2MzYgNjAsOTYuMTM2MzYzNiBDNDQuMzcyNzI3Myw5Ni4xMzYzNjM2IDMxLjE0NTQ1NDUsODUuNTgxODE4MiAyNi40MjcyNzI3LDcxLjQgTDYuMzgxODE4MTgsNzEuNCBMNi4zODE4MTgxOCw4Ni45NDU0NTQ1IEMxNi4yNTQ1NDU1LDEwNi41NTQ1NDUgMzYuNTQ1NDU0NSwxMjAgNjAsMTIwIEw2MCwxMjAgWiIgaWQ9IlNoYXBlIiBmaWxsPSIjMzRBODUzIj48L3BhdGg+CiAgICAgICAgICAgICAgICAgICAgPHBhdGggZD0iTTI2LjQyNzI3MjcsNzEuNCBDMjUuMjI3MjcyNyw2Ny44IDI0LjU0NTQ1NDUsNjMuOTU0NTQ1NSAyNC41NDU0NTQ1LDYwIEMyNC41NDU0NTQ1LDU2LjA0NTQ1NDUgMjUuMjI3MjcyNyw1Mi4yIDI2LjQyNzI3MjcsNDguNiBMMjYuNDI3MjcyNywzMy4wNTQ1NDU1IEw2LjM4MTgxODE4LDMzLjA1NDU0NTUgQzIuMzE4MTgxODIsNDEuMTU0NTQ1NSAwLDUwLjMxODE4MTggMCw2MCBDMCw2OS42ODE4MTgyIDIuMzE4MTgxODIsNzguODQ1NDU0NSA2LjM4MTgxODE4LDg2Ljk0NTQ1NDUgTDI2LjQyNzI3MjcsNzEuNCBMMjYuNDI3MjcyNyw3MS40IFoiIGlkPSJTaGFwZSIgZmlsbD0iI0ZCQkMwNSI+PC9wYXRoPgogICAgICAgICAgICAgICAgICAgIDxwYXRoIGQ9Ik02MCwyMy44NjM2MzY0IEM2OC44MDkwOTA5LDIzLjg2MzYzNjQgNzYuNzE4MTgxOCwyNi44OTA5MDkxIDgyLjkzNjM2MzYsMzIuODM2MzYzNiBMMTAwLjE0NTQ1NSwxNS42MjcyNzI3IEM4OS43NTQ1NDU1LDUuOTQ1NDU0NTUgNzYuMTcyNzI3MywwIDYwLDAgQzM2LjU0NTQ1NDUsMCAxNi4yNTQ1NDU1LDEzLjQ0NTQ1NDUgNi4zODE4MTgxOCwzMy4wNTQ1NDU1IEwyNi40MjcyNzI3LDQ4LjYgQzMxLjE0NTQ1NDUsMzQuNDE4MTgxOCA0NC4zNzI3MjczLDIzLjg2MzYzNjQgNjAsMjMuODYzNjM2NCBMNjAsMjMuODYzNjM2NCBaIiBpZD0iU2hhcGUiIGZpbGw9IiNFQTQzMzUiPjwvcGF0aD4KICAgICAgICAgICAgICAgICAgICA8cGF0aCBkPSJNMCwwIEwxMjAsMCBMMTIwLDEyMCBMMCwxMjAgTDAsMCBaIiBpZD0iU2hhcGUiPjwvcGF0aD4KICAgICAgICAgICAgICAgIDwvZz4KICAgICAgICAgICAgPC9nPgogICAgICAgIDwvZz4KICAgIDwvZz4KPC9zdmc+Cg==';

export default function Leaders() {
  const [params] = useSearchParams();
  const [rows, setRows] = useState<CheckIn[] | null>(null);
  const [message, setMessage] = useState('');
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [loginUnavailable, setLoginUnavailable] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [profile, setProfile] = useState<{ email: string; picture: string | null; manual?: boolean; canAccessSystem?: boolean } | null>(null);
  const [notifications, setNotifications] = useState<{ newSubmissions: number; pendingAccounts: number;
    submissions: { id: string; submitted_at: string; name: string | null }[];
    requests: { email: string; created_at: string }[];
  } | null>(null);
  const [notificationError, setNotificationError] = useState(false);
  const [notificationRefresh, setNotificationRefresh] = useState(0);
  const [notificationReview, setNotificationReview] = useState(false);
  const [accountSearch, setAccountSearch] = useState('');
  const notificationsMenu = useRef<HTMLDetailsElement>(null);
  const [metrics, setMetrics] = useState<SubmissionMetrics | null>(null);
  const [points, setPoints] = useState<SubmissionPoint[]>([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [trend, setTrend] = useState('10');
  const [range, setRange] = useState('all');
  const [customDates, setCustomDates] = useState({ start: '', end: '' });
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [selection, setSelection] = useState<string[]>([]);
  const [actionRow, setActionRow] = useState<string | null>(null);
  const [queue, setQueue] = useState<Queue>('all');
  const [loadedRequest, setLoadedRequest] = useState('');
  const [reload, setReload] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsSection, setAnalyticsSection] = useState<AnalyticsSection>('Overview');
  const [view, setView] = useState<'submissions' | 'summary' | 'export' | 'system' | 'users' | 'audit'>('submissions');
  const [exportScope, setExportScope] = useState<AnalyticsSection | 'all' | 'submissions'>('submissions');
  const [submissionScope, setSubmissionScope] = useState<'current' | 'selected' | 'filtered'>('current');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [search, setSearch] = useState('');
  const [sexFilter, setSexFilter] = useState<SexFilter>('All');
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState<CheckIn | null>(null);
  const [busy, setBusy] = useState(false);
  const queueControls = useRef<HTMLDivElement | null>(null);
  const activeRow = useRef<HTMLElement | null>(null);
  const accountMenu = useRef<HTMLDetailsElement>(null);
  const mobileMenuButton = useRef<HTMLButtonElement | null>(null);
  const mobileCloseButton = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const desktopMedia = window.matchMedia('(min-width: 768px)');
    const handleMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileNavOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        window.requestAnimationFrame(() => mobileMenuButton.current?.focus());
      }
    };
    desktopMedia.addEventListener('change', handleMediaChange);
    window.addEventListener('keydown', handleKeyDown);
    window.requestAnimationFrame(() => mobileCloseButton.current?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      desktopMedia.removeEventListener('change', handleMediaChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearchTerm(search.trim()); setPage(1); }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const request = new URLSearchParams({
    action: 'workspace', queue, status: filter, sex: sexFilter, search: searchTerm,
    range, ...(range === 'custom' ? customDates : {}), sort, page: String(page), size: String(size), trend,
  }).toString();
  const requestKey = request + ':' + reload;
  const loading = loadedRequest !== requestKey;
  const pages = Math.max(1, Math.ceil(filteredTotal / size));

  useEffect(() => {
    const controller = new AbortController();
    setSelection([]);
    setActionRow(null);
    async function load() {
      try {
        const response = await fetch(api + '?' + request, { signal: controller.signal, cache: 'no-store' });
        if (response.status === 404) {
          setLoginUnavailable(true);
          setRequiresLogin(true);
          return;
        }
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setRows(null);
          setProfile(null);
          setSelected(null);
          setRequiresLogin(true);
          return;
        }
        if (!response.ok) throw new Error(result.error);
        setRequiresLogin(false);
        setRows(result.rows);
        setMetrics(result.metrics);
        setProfile(result.profile ?? null);
        setPoints(result.trend);
        setFilteredTotal(result.filteredTotal);
        setLoadedRequest(requestKey);
        const lastPage = Math.max(1, Math.ceil(result.filteredTotal / size));
        if (page > lastPage) setPage(lastPage);
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadedRequest(requestKey);
          setRows(current => current === null ? null : []);
          setFilteredTotal(0);
          setMessage(error instanceof Error ? error.message : 'Could not load submissions.');
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [request, requestKey, page, size]);

  const signedInEmail = profile?.email;
  useEffect(() => {
    if (!signedInEmail) {
      setNotifications(null);
      setNotificationError(false);
      return;
    }
    const controller = new AbortController();
    let loadingNotifications = false;
    async function refresh() {
      if (loadingNotifications) return;
      loadingNotifications = true;
      try {
        const response = await fetch(api + '?action=notifications', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error();
        const counts = await response.json();
        if (!controller.signal.aborted) {
          setNotifications(counts);
          setNotificationError(false);
        }
      } catch {
        if (!controller.signal.aborted) setNotificationError(true);
      } finally {
        loadingNotifications = false;
      }
    }
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [signedInEmail, notificationRefresh, reload]);

  async function openNotification(id: string) {
    if (notificationReview) return;
    setNotificationReview(true);
    try {
      const response = await fetch(api + '?' + new URLSearchParams({ action: 'checkIn', id }), { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      activeRow.current = notificationsMenu.current?.querySelector('summary') ?? null;
      setMessage('');
      setView('submissions');
      setSelected(result.row);
      setMobileNavOpen(false);
      if (notificationsMenu.current) notificationsMenu.current.open = false;
    } catch (error) {
      leaderToast.error(error instanceof Error ? error.message : 'Could not open this check-in.');
    } finally {
      setNotificationReview(false);
    }
  }

  function openNotificationUsers(email = '') {
    setAccountSearch(email);
    setView('users');
    setMobileNavOpen(false);
    if (notificationsMenu.current) notificationsMenu.current.open = false;
    window.scrollTo(0, 0);
  }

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
      leaderToast.success('Follow-up saved.');
      setReload(current => current + 1);
    } catch (error) {
      leaderToast.error(error instanceof Error ? error.message : 'Could not save follow-up.');
    } finally {
      setBusy(false);
    }
  }

  function selectQueue(value: Queue) {
    setMessage('');
    setQueue(value);
    setPage(1);
  }

  function quickStatus(value: string) {
    selectQueue('all');
    setFilter(value);
  }

  function clearFilters() {
    quickStatus('All');
    setSexFilter('All');
    setSearch('');
    setSearchTerm('');
    setRange('all');
    setCustomDates({ start: '', end: '' });
  }

  const exportCount = submissionScope === 'filtered' ? filteredTotal : submissionScope === 'selected' ? selection.length : rows?.length ?? 0;
  const canExportSubmissions = !exporting && !loading && customDates.start !== 'pending' && search.trim() === searchTerm && exportCount > 0;

  function openExport() {
    setMobileNavOpen(false);
    if (view === 'export') return;
    setExportScope(view === 'summary' ? analyticsSection : 'submissions');
    setSubmissionScope(selection.length ? 'selected' : 'current');
    setExportError('');
    setView('export');
    window.scrollTo(0, 0);
  }

  async function exportRows(format: 'csv' | 'pdf') {
    if (!canExportSubmissions) return;
    setExportError('');
    setExporting(true);
    try {
      let exported = (rows ?? []).filter(row => submissionScope !== 'selected' || selection.includes(row.id));
      if (submissionScope === 'filtered') {
        const query = new URLSearchParams(request);
        query.set('action', 'workspaceExport');
        const response = await fetch(api + '?' + query, { cache: 'no-store' });
        if (!response.ok) throw new Error('Could not export submissions. Check your leader session and try again.');
        exported = (await response.json()).rows;
      }
      if (!exported.length) throw new Error('No submissions match this export. Refresh the list and try again.');
      const columns = ['Reference', 'Name', 'Sex', 'Submitted', 'Assigned leader', 'Follow-up date', 'Status'];
      const records = exported.map(row => [row.id, row.answers.name?.[0] ?? '', recordedSex(row),
        submissionDate.format(new Date(row.submitted_at)), row.assigned_to, row.follow_up_on ?? '', row.status]);
      const label = submissionScope === 'current' ? `Current page · Page ${page}`
        : submissionScope === 'selected' ? 'Selected submissions' : 'All matching submissions';
      const dateLabel = range === 'custom' ? `${customDates.start} to ${customDates.end}`
        : ({ all: 'All time', today: 'Today', '7': 'Last 7 days', '30': 'Last 30 days' })[range];
      const context = `${dateLabel} · ${queues.find(item => item.value === queue)?.label ?? queue} · ${filter === 'All' ? 'All statuses' : filter} · ${sexFilter === 'All' ? 'All sex categories' : sexFilter}${searchTerm ? ` · Search: ${searchTerm}` : ''}`;
      if (submissionScope !== 'filtered') recordLeaderActivity(api, 'submissionExport');
      if (format === 'pdf') printLeaderReport('Submissions', `${label} · ${records.length} records · Manila time`,
        [{ title: 'Submission register', columns, rows: records, note: context }], true);
      else downloadLeaderCsv('lifegen-submissions-' + submissionScope,
        [...columns, 'Scope', 'Filters', 'Time zone'], records.map(row => [...row, label, context, 'Asia/Manila']));
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Could not export submissions.');
    } finally {
      setExporting(false);
    }
  }

  if (requiresLogin) {
    const registering = authMode === 'register';
    const googleLabel = 'Sign in with Google';
    const googleClass = 'flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-800 shadow-sm transition-colors hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-700 disabled:opacity-60';
    return (
      <main id="main-content" className="grid flex-1 place-items-center bg-white px-5 py-12 text-slate-900 sm:bg-[#f5f3fb] sm:py-20">
        <section aria-labelledby="leader-sign-in-title" className="w-full max-w-[29rem] space-y-6 rounded-3xl bg-white sm:border sm:border-violet-100 sm:p-9 sm:shadow-[0_16px_56px_-40px_#422678]">
          <header className="text-center">
            <span className="mx-auto mb-6 grid size-12 place-items-center rounded-xl bg-violet-100 text-violet-700 shadow-sm">
              <LockKeyhole size={22} aria-hidden="true" />
            </span>
            <h1 id="leader-sign-in-title" className="text-3xl font-bold tracking-tight">{registering ? 'Create your account' : 'Log in to your account'}</h1>
            <p className="mt-2 text-sm text-slate-600">{registering ? 'Register with your email and password. A superadmin will review your request.' : 'Welcome back to the LifeGen Youth Welfare Leaders Portal.'}</p>
          </header>
          <div role="group" aria-label="Account access" className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {(['register', 'login'] as const).map(mode => <button key={mode} type="button" aria-pressed={authMode === mode}
              className="min-h-10 rounded-[.6rem] border border-transparent px-3 text-sm font-semibold text-slate-600 aria-pressed:border-slate-200 aria-pressed:bg-white aria-pressed:text-slate-900 aria-pressed:shadow-sm"
              onClick={() => setAuthMode(mode)}>{mode === 'register' ? 'Sign up' : 'Log in'}</button>)}
          </div>
          {params.has('error') && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">
            {params.get('error') === 'access' ? 'This Google account does not have access yet. Choose Sign up to request approval with an email and password.' : 'Google sign-in could not be completed. Please try again.'}
          </p>}
          {params.get('registration') === 'pending' && <p role="status" className="rounded-lg bg-violet-50 p-3 text-sm text-violet-900">
            Google sign-in successful. Your request is pending superadmin approval. Return here after approval to open the Dashboard.
          </p>}
          <LeaderPasswordForm key={authMode} api={api} registering={registering} unavailable={loginUnavailable} />
          {!registering && <div className="space-y-3">
            {loginUnavailable ? <button type="button" disabled className={googleClass}>
              <img src={googleIcon} width={20} height={20} alt="" /> {googleLabel}
            </button> : <a href={api + '?action=login'} className={googleClass}>
              <img src={googleIcon} width={20} height={20} alt="" /> {googleLabel}
            </a>}
          </div>}
          {!loginUnavailable && !registering && <p className="text-center">
            <a href={api + '?action=publicEditorLogin'} className="text-sm font-semibold text-violet-700 hover:underline">Sign in to edit the public website</a>
          </p>}
          {loginUnavailable && <p className="text-center text-xs text-slate-600">Leader sign-in requires the live server.</p>}
          <footer className="space-y-4 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
            <p>{registering ? 'Already have access?' : "Don't have an account?"}{' '}
              <button type="button" className="font-semibold text-violet-700 hover:underline"
                onClick={() => setAuthMode(registering ? 'login' : 'register')}>{registering ? 'Log in' : 'Sign up'}</button>
            </p>
            <Link to="/" className="inline-flex items-center gap-2 font-semibold text-slate-600 hover:text-violet-800">
              <ArrowLeft size={16} aria-hidden="true" /> Back to LifeGen
            </Link>
          </footer>
        </section>
      </main>
    );
  }

  return (
    <main id="main-content" className={`flex-1 ${rows ? `analytics-workspace ${view === 'submissions' ? 'submission-workspace' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}` : ''} ${view === 'users' ? 'bg-[#f3f2fa]' : 'bg-[#f4f6f8]'} px-3 py-4 text-slate-900 sm:px-6 sm:py-6`}>
      <div className="mx-auto grid max-w-[96rem] items-start gap-4 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-x-6">
        <header className="workspace-header flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 lg:col-span-2">
          {rows && <button ref={mobileMenuButton} type="button" className="mobile-nav-trigger"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileNavOpen} aria-controls="leader-workspace-nav"
            onClick={() => {
              if (notificationsMenu.current) notificationsMenu.current.open = false;
              if (accountMenu.current) accountMenu.current.open = false;
              setMobileNavOpen(open => !open);
            }}>
            <Menu size={24} aria-hidden="true" />
          </button>}
          {rows && <Link to="/#top" aria-label="LifeGen Youth Welfare home" className="mobile-header-brand"
            onClick={() => setMobileNavOpen(false)}>
            <img src="/lgyw-logo.webp" alt="" width={125} height={40} />
          </Link>}
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Leader dashboard</h1>
          {rows && <div className="workspace-actions">
            <details className="workspace-notifications" ref={notificationsMenu}
              onToggle={event => {
                if (event.currentTarget.open) {
                  setNotificationRefresh(value => value + 1);
                  setMobileNavOpen(false);
                  if (accountMenu.current) accountMenu.current.open = false;
                }
              }}
              onKeyDown={event => {
                if (event.key !== 'Escape' || !event.currentTarget.open) return;
                event.currentTarget.open = false;
                event.currentTarget.querySelector('summary')?.focus();
              }}>
              <summary className="workspace-bell" aria-label="Notifications" title="Notifications">
                <Bell size={22} aria-hidden="true" />
                {Boolean(notifications && (notifications.newSubmissions || notifications.pendingAccounts)) && <span className="workspace-bell-dot" aria-hidden="true" />}
              </summary>
              <div className="workspace-popover">
                <h2 className="font-bold">Notifications</h2>
                {notifications && (notifications.newSubmissions > 0 || notifications.pendingAccounts > 0) ? (
                  <div className="max-h-[55vh] space-y-3 overflow-y-auto">
                    {profile?.canAccessSystem && notifications.pendingAccounts > 0 && <section>
                      <button type="button" className="workspace-notification-link font-semibold" onClick={() => openNotificationUsers()}>
                        <span>Pending account requests</span><strong>{notifications.pendingAccounts}</strong>
                      </button>
                      <ul className="mt-1 space-y-1">{notifications.requests.map(item => <li key={item.email}>
                        <button type="button" className="workspace-notification-link text-left" onClick={() => openNotificationUsers(item.email)}>
                          <span className="min-w-0 break-all">{item.email}</span>
                          <time className="shrink-0 text-slate-600" dateTime={item.created_at}>{submissionDate.format(new Date(item.created_at))}</time>
                        </button>
                      </li>)}</ul>
                    </section>}
                    {notifications.newSubmissions > 0 && <section>
                      <button type="button" className="workspace-notification-link font-semibold" onClick={() => {
                        clearFilters();
                        quickStatus('New');
                        setView('submissions');
                        setMobileNavOpen(false);
                        if (notificationsMenu.current) notificationsMenu.current.open = false;
                        window.scrollTo(0, 0);
                      }}><span>New form submissions</span><strong>{notifications.newSubmissions}</strong></button>
                      <ul className="mt-1 space-y-1">{notifications.submissions.map(item => <li key={item.id}>
                        <button type="button" className="workspace-notification-link text-left" disabled={notificationReview} onClick={() => void openNotification(item.id)}>
                          <span className="min-w-0 break-words">{item.name ?? 'Unnamed check-in'}</span>
                          <time className="shrink-0 text-slate-600" dateTime={item.submitted_at}>{submissionDate.format(new Date(item.submitted_at))}</time>
                        </button>
                      </li>)}</ul>
                    </section>}
                  </div>
                ) : <p className="text-xs text-slate-600" role="status">{notificationError ? 'Notifications are unavailable.' : notifications ? 'No new notifications.' : 'Loading notifications…'}</p>}
              </div>
            </details>
            <details className="workspace-account" ref={accountMenu}
              onToggle={event => {
                if (event.currentTarget.open) {
                  setMobileNavOpen(false);
                  if (notificationsMenu.current) notificationsMenu.current.open = false;
                }
              }}
              onKeyDown={event => {
              if (event.key !== 'Escape' || !event.currentTarget.open) return;
              event.currentTarget.open = false;
              event.currentTarget.querySelector('summary')?.focus();
            }}>
              <summary aria-label="Leader account" title={profile?.email ?? 'Leader account'}>
                <span>{profile?.picture
                  ? <img src={profile.picture} alt="" referrerPolicy="no-referrer"
                    onError={() => setProfile(current => current ? { ...current, picture: null } : null)} />
                  : <UserRound size={21} aria-hidden="true" />}</span><ChevronDown size={16} aria-hidden="true" />
              </summary>
              <div className="workspace-popover">
              <h2 className="text-xs font-semibold text-slate-500">{profile?.manual ? 'Manual account' : 'Google account'}</h2>
              {profile?.email && <p className="break-all font-semibold">{profile.email}</p>}
              {profile && !profile.manual && !profile.picture && <a href={api + '?action=login'} className="text-xs font-semibold text-violet-700 hover:underline">Reconnect to Google</a>}
              {profile?.manual && <LeaderProfilePhoto api={api} picture={profile.picture}
                onChange={picture => {
                  setProfile(current => current ? { ...current, picture } : null);
                  setReload(value => value + 1);
                }} />}
              <button type="button" disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50" onClick={async () => {
            setBusy(true);
            try {
              const response = await fetch(api + '?action=logout', { method: 'POST' });
              if (!response.ok) throw new Error();
              setMobileNavOpen(false);
              setRows(null);
              setProfile(null);
              setSelected(null);
              setMessage('');
              setRequiresLogin(true);
            } catch { leaderToast.error('Could not sign out. Please try again.'); }
            finally { setBusy(false); }
          }}><LogOut size={16} aria-hidden="true" /> Sign out</button></div></details></div>}
        </header>
        {message && !selected && <p role="status" className={'rounded-xl bg-white p-4 lg:col-span-2'}>{message}</p>}
        {!rows && !requiresLogin && !message && <p role="status">Checking leader access…</p>}
        {rows && <div className="mobile-nav-backdrop" data-open={mobileNavOpen} aria-hidden="true"
          onClick={() => {
            setMobileNavOpen(false);
            window.requestAnimationFrame(() => mobileMenuButton.current?.focus());
          }} />}
        {rows && <nav id="leader-workspace-nav" aria-label="Leader workspace" data-mobile-open={mobileNavOpen}
          className="workspace-nav flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-2 lg:sticky lg:top-24 lg:flex-col">
          <div className="sidebar-header">
            <div className="sidebar-brand-row" ref={node => { if (node) node.inert = sidebarCollapsed && !mobileNavOpen; }}
              aria-hidden={(sidebarCollapsed && !mobileNavOpen) || undefined}>
              <Link to="/" aria-label="LifeGen Youth Welfare home" onClick={() => setMobileNavOpen(false)}>
                <img src="/lgyw-logo.webp" alt="" />
              </Link>
            </div>
            <button ref={mobileCloseButton} type="button" className="mobile-nav-close"
              aria-label="Close navigation menu"
              onClick={() => {
                setMobileNavOpen(false);
                window.requestAnimationFrame(() => mobileMenuButton.current?.focus());
              }}>
              <X size={22} aria-hidden="true" />
            </button>
            <button type="button" className="sidebar-header-control sidebar-toggle"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!sidebarCollapsed} aria-controls="analytics-sidebar-navigation"
              onClick={() => { if (!sidebarCollapsed) setAnalyticsOpen(false); setSidebarCollapsed(!sidebarCollapsed); }}>
              {sidebarCollapsed ? <ChevronsRight size={18} aria-hidden="true" /> : <ChevronsLeft size={18} aria-hidden="true" />}
            </button>
            <Link to="/" className="sidebar-header-control sidebar-public-link"
              title="LGYW Side" onClick={() => setMobileNavOpen(false)}>
              <House size={18} aria-hidden="true" />
              <span className="sidebar-item-label">LGYW Side</span>
            </Link>
          </div>
          <div id="analytics-sidebar-navigation" className="sidebar-navigation">
          <div className="sidebar-links">
          <button type="button" aria-pressed={view === 'submissions'} title="Dashboard"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 aria-pressed:bg-[#e4efe4]"
            onClick={() => {
              setView('submissions');
              if (window.matchMedia('(max-width: 1023px)').matches) setAnalyticsOpen(false);
              setMobileNavOpen(false);
              window.scrollTo(0, 0);
            }}>
            <ClipboardList size={17} aria-hidden="true" /> <span className="sidebar-item-label">Dashboard</span>
          </button>
          <div className="min-w-0">
            <button type="button" aria-expanded={analyticsOpen} aria-controls="analytics-views" title="Response Analytics" data-active={view === 'summary'}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-600 hover:bg-slate-50"
              onClick={() => {
                if (sidebarCollapsed && window.matchMedia('(min-width: 1024px)').matches) {
                  setSidebarCollapsed(false);
                  setAnalyticsOpen(true);
                } else {
                  setAnalyticsOpen(open => !open);
                }
              }}>
              <BarChart3 size={17} className="shrink-0" aria-hidden="true" /> <span className="sidebar-item-label">Response Analytics</span>
              <ChevronDown size={15} aria-hidden="true" className={`analytics-chevron ml-auto shrink-0 ${analyticsOpen ? 'rotate-180' : ''}`} />
            </button>
            <div id="analytics-views" className="analytics-disclosure" data-open={analyticsOpen} aria-hidden={!analyticsOpen}>
              <ul className="min-h-0 overflow-hidden">
                {analyticsViews.map(label => (
                  <li key={label} className="mx-2 border-l border-violet-200 pl-2 first:mt-1">
                    <button type="button" tabIndex={analyticsOpen ? 0 : -1}
                      aria-current={view === 'summary' && analyticsSection === label ? 'page' : undefined}
                      className="w-full rounded-lg px-2.5 py-2 text-left text-sm text-slate-700 hover:bg-violet-50 aria-[current=page]:bg-violet-100 aria-[current=page]:font-semibold aria-[current=page]:text-violet-900"
                      onClick={() => {
                        setAnalyticsSection(label);
                        setView('summary');
                        if (window.matchMedia('(max-width: 1023px)').matches) setAnalyticsOpen(false);
                        setMobileNavOpen(false);
                        window.scrollTo(0, 0);
                      }}>
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <button type="button" aria-pressed={view === 'export'} title="Export"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            onClick={openExport}>
            <Download size={17} aria-hidden="true" /> <span className="sidebar-item-label">Export</span>
          </button>
          {profile && <button type="button" aria-pressed={view === 'users'} title="Users"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            onClick={() => openNotificationUsers()}>
            <UserRound size={17} aria-hidden="true" /> <span className="sidebar-item-label">Users</span>
          </button>}
          {profile && <button type="button" aria-pressed={view === 'audit'} title="Audit Log"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            onClick={() => { setView('audit'); setMobileNavOpen(false); window.scrollTo(0, 0); }}>
            <History size={17} aria-hidden="true" /> <span className="sidebar-item-label">Audit Log</span>
          </button>}
          {profile?.canAccessSystem && <button type="button" aria-pressed={view === 'system'} title="System"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            onClick={() => { setView('system'); setMobileNavOpen(false); window.scrollTo(0, 0); }}>
            <Archive size={17} aria-hidden="true" /> <span className="sidebar-item-label">System</span>
          </button>}
          </div>
          </div>
          <div className="mobile-drawer-artwork" aria-hidden="true" />
        </nav>}
        {rows && profile && view === 'users' && <section className="submission-dashboard workspace-view-enter min-w-0 space-y-4" aria-labelledby="users-title">
          <div className="analytics-heading flex items-center gap-3">
            <span className="analytics-heading-icon"><UserRound size={23} aria-hidden="true" /></span>
            <div><h2 id="users-title" className="text-2xl font-bold tracking-tight sm:text-[2rem]">Users</h2><span className="text-sm text-slate-600">{profile.canAccessSystem ? 'Manage leader accounts and their access to the portal.' : 'Your leader account details.'}</span></div>
          </div>
          {profile.canAccessSystem ? <LeaderAccounts key={accountSearch} initialSearch={accountSearch} api={api} email={profile.email} googleIcon={googleIcon} onChange={() => setNotificationRefresh(value => value + 1)} />
            : <div className="submission-card p-4">
              <h3 className="font-semibold">Your account</h3>
              <p className="mt-2 break-all text-sm">{profile.email}</p>
              <p className="mt-1 text-sm text-slate-600">{profile.manual ? 'Manual account' : 'Google account'}</p>
            </div>}
        </section>}
        {rows && profile && view === 'audit' && <section className="submission-dashboard workspace-view-enter min-w-0 space-y-4" aria-label="Audit Log">
          <LeaderAudit api={api} ownActivity={!profile.canAccessSystem} />
        </section>}
        {rows && profile?.canAccessSystem && view === 'system' && <section className="submission-dashboard workspace-view-enter min-w-0 space-y-4" aria-labelledby="system-title">
          <div className="analytics-heading flex items-center gap-3">
            <span className="analytics-heading-icon"><Archive size={23} aria-hidden="true" /></span>
            <h2 id="system-title" className="text-2xl font-bold tracking-tight sm:text-[2rem]">System</h2>
          </div>
          <div className="grid gap-3 xl:grid-cols-2">
            <article className="submission-card space-y-3 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 font-bold"><Archive size={19} className="text-violet-700" aria-hidden="true" /> Backup &amp; recovery</h3>
              <p className="text-sm text-slate-600">Database snapshots and restore history are managed in Neon. A database administrator can check the production branch’s restore window and recover to a separate branch for verification.</p>
              <a className="submission-button inline-flex" href="https://console.neon.tech/">Open Neon Console</a>
            </article>
            <article className="submission-card space-y-3 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 font-bold"><FileText size={19} className="text-violet-700" aria-hidden="true" /> Schema package</h3>
              <p className="text-sm text-slate-600">Includes the PostgreSQL schema, follow-up tables, import schema, and recovery instructions. The ZIP contains structure only. Respondent records are backed up separately.</p>
              <a className="submission-button inline-flex" href={api + '?action=schemaZip'} download><Download size={16} aria-hidden="true" /> Download schema ZIP</a>
            </article>
          </div>
        </section>}
        {rows && (view === 'summary' || view === 'export') && <div className={view === 'export' ? 'leader-export-workspace' : 'contents'}>
        {view === 'export' && <section className="submission-dashboard leader-export workspace-view-enter min-w-0 space-y-4">
          <div className="analytics-heading flex items-center gap-3">
            <span className="analytics-heading-icon"><Download size={23} aria-hidden="true" /></span>
            <div><h2 className="text-2xl font-bold tracking-tight sm:text-[2rem]">Export</h2>
              <p className="text-sm text-slate-600">Choose a report and download or print it.</p></div>
          </div>
          <div className="submission-card leader-export-card">
            <label className="leader-export-field">Report
              <select aria-label="Report" value={exportScope} onChange={event => { setExportScope(event.target.value as typeof exportScope); setExportError(''); }}>
                <option value="submissions">Submissions</option>
                {analyticsViews.map(section => <option key={section}>{section}</option>)}
                <option value="all">All analytics sections</option>
              </select>
            </label>
            {exportScope === 'submissions' && <>
              <label className="leader-export-field">Submission scope
                <select aria-label="Submission scope" value={submissionScope} onChange={event => setSubmissionScope(event.target.value as typeof submissionScope)}>
                  <option value="current">Current page ({rows.length})</option>
                  <option value="selected" disabled={!selection.length}>Selected rows ({selection.length})</option>
                  <option value="filtered">All matching active filters ({filteredTotal})</option>
                </select>
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="submission-button" disabled={!canExportSubmissions}
                  onClick={() => void exportRows('csv')}><Download size={16} /> Download CSV</button>
                <button type="button" className="submission-button" disabled={!canExportSubmissions}
                  onClick={() => void exportRows('pdf')}><FileText size={16} /> Print / Save PDF</button>
              </div>
              {customDates.start === 'pending' && <p role="status">Apply the custom dates in Dashboard before exporting.</p>}
              {exporting && <p role="status">Preparing submissions…</p>}
              {exportError && <p role="alert">{exportError}</p>}
            </>}
          </div>
        </section>}
          <Suspense fallback={view === 'summary' || exportScope !== 'submissions' ? <p role="status" className="workspace-loading">Loading response summary…</p> : null}>
            <div className={view === 'export' ? `leader-export-analytics ${exportScope === 'submissions' ? 'hidden' : ''}` : 'contents'}>
              <ResponsesSummary api={api} activeSection={analyticsSection}
                exportScope={view === 'export' && exportScope !== 'submissions' ? exportScope : undefined} />
            </div>
          </Suspense>
        </div>}
        {rows && view === 'submissions' && <div className="submission-dashboard workspace-view-enter min-w-0 space-y-3">
          <div className="analytics-heading flex items-center gap-3">
            <span className="analytics-heading-icon"><ClipboardList size={24} aria-hidden="true" /></span>
            <div><h2 className="text-2xl font-bold tracking-tight sm:text-[2rem]">Dashboard</h2></div>
          </div>
          {metrics && <>
            <div className="submission-kpis">
              {[
                { label: 'Total Submissions', count: metrics.total, Icon: FileText, color: '#6d28d9', activate: () => quickStatus('All') },
                { label: 'In Follow-up', count: metrics.followUp, Icon: Send, color: '#0369a1', activate: () => quickStatus('In Follow-up') },
                { label: 'Completed', count: metrics.completed, Icon: CircleCheck, color: '#15803d', activate: () => quickStatus('Completed') },
                { label: 'Overdue', count: metrics.overdue, Icon: Clock, color: '#c2410c', activate: () => { setFilter('All'); selectQueue('overdue'); } },
              ].map(({ label, count, Icon, color, activate }) => <button key={label} type="button" onClick={activate}
                style={{ '--metric-color': color } as React.CSSProperties}>
                <span className="metric-symbol"><Icon size={22} aria-hidden="true" /></span>
                <span>{label}<strong>{count}</strong>
                  {label === 'Total Submissions' && metrics.previous > 0 && <small className="block text-slate-600">
                    {new Intl.NumberFormat('en-PH', { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1 })
                      .format((metrics.recent - metrics.previous) / metrics.previous)} vs previous 30 days
                  </small>}
                </span>
              </button>)}
            </div>
            <Suspense fallback={<p role="status">Loading submission charts…</p>}>
              <SubmissionCharts metrics={metrics} points={points} trend={trend} onTrend={setTrend} onStatus={status => { clearFilters(); quickStatus(status); }}
                onDate={(start, end) => { clearFilters(); setCustomDates({ start, end }); setRange('custom'); }} />
            </Suspense>
          </>}
          <section className="submission-card submission-management">
            <div className="submission-panel-heading"><h2><List size={22} className="text-violet-700" aria-hidden="true" /> Submissions</h2>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="submission-button" disabled={loading}
                  onClick={() => { setMessage(''); setReload(value => value + 1); }}>
                  <RefreshCw size={16} className={loading ? 'motion-safe:animate-spin' : undefined} /> {loading ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>
            </div>
            <div ref={queueControls} role="group" aria-label="Follow-up queue" className="submission-queues">
              {queues.map(({ value, label }) => <button key={value} type="button" aria-pressed={queue === value} onClick={() => selectQueue(value)}>
                {label}{metrics && <span>{metrics[{ all: 'total', unassigned: 'unassigned', today: 'dueToday', overdue: 'overdue' }[value]]}</span>}
              </button>)}
            </div>
            <div className="submission-filters">
              <label className="submission-field"><Search size={17} aria-hidden="true" /><span className="sr-only">Search check-ins</span>
                <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, assignee, or reference…" /></label>
              <label className="submission-field"><UserRound size={16} aria-hidden="true" /><span className="sr-only">Filter by sex</span>
                <select value={sexFilter} onChange={event => { setSexFilter(event.target.value as SexFilter); setPage(1); }}>
                  {sexFilters.map(value => <option key={value} value={value}>{value === 'All' ? 'All Sex' : value}</option>)}
                </select>
              </label>
              <label className="submission-field"><Layers size={16} aria-hidden="true" /><span className="sr-only">Filter by status</span>
                <select value={filter} onChange={event => { setFilter(event.target.value); setPage(1); }}>
                  <option value="All">All Statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}
                </select>
              </label>
              <label className="submission-field"><CalendarDays size={16} aria-hidden="true" /><span className="sr-only">Submission date filter</span>
                <select value={range === 'custom' || customDates.start === 'pending' ? 'custom' : range} onChange={event => {
                  const value = event.target.value;
                  if (value === 'custom') { if (range !== 'custom') setCustomDates({ start: 'pending', end: '' }); return; }
                  setCustomDates({ start: '', end: '' }); setRange(value); setPage(1);
                }}>
                  <option value="all">All Time</option><option value="today">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="custom">Custom dates</option>
                </select>
              </label>
            </div>
            {(range === 'custom' || customDates.start === 'pending') && <form className="submission-context" onSubmit={event => {
              event.preventDefault();
              const dates = new FormData(event.currentTarget);
              const start = String(dates.get('start')), end = String(dates.get('end'));
              if (start > end) { setMessage('Choose an end date on or after the start date.'); return; }
              setMessage(''); setCustomDates({ start, end }); setRange('custom'); setPage(1);
            }}>
              <label>From <input name="start" type="date" required defaultValue={customDates.start === 'pending' ? '' : customDates.start} /></label>
              <label>To <input name="end" type="date" required defaultValue={customDates.end} /></label>
              <button className="submission-button">Apply dates</button>
            </form>}
            {(search || sexFilter !== 'All' || filter !== 'All' || range !== 'all' || customDates.start === 'pending' || queue !== 'all') &&
              <button type="button" className="submission-clear" onClick={clearFilters}>Clear filters</button>}
            {selection.length > 0 && <div className="submission-context"><strong>{selection.length} selected</strong>
              <button type="button" className="submission-clear" onClick={() => setSelection([])}>Clear selection</button>
            </div>}
            <button type="button" className="submission-button mb-2 sm:hidden" onClick={() => { setSort(value => value === 'newest' ? 'oldest' : 'newest'); setPage(1); }}>
              <ArrowDownUp size={14} aria-hidden="true" /> {sort === 'newest' ? 'Newest first' : 'Oldest first'}
            </button>
            {loading ? <div role="status" className="submission-loading">Loading submissions…</div> : rows.length ? (
              <table aria-label="Check-in submissions" className="submission-table">
                <thead><tr>
                  <th scope="col"><input type="checkbox" aria-label="Select all on page" checked={selection.length === rows.length}
                    onChange={event => setSelection(event.target.checked ? rows.map(row => row.id) : [])} /></th>
                  <th scope="col">Name</th><th scope="col" className="hidden sm:table-cell">Sex</th>
                  <th scope="col" aria-sort={sort === 'newest' ? 'descending' : 'ascending'} className="hidden sm:table-cell">
                    <button type="button" aria-label="Toggle submitted date sort" onClick={() => { setSort(value => value === 'newest' ? 'oldest' : 'newest'); setPage(1); }}>Submitted <ArrowDownUp size={13} /></button>
                  </th>
                  <th scope="col" className="hidden lg:table-cell">Follow-up</th><th scope="col">Status</th><th scope="col">Actions</th>
                </tr></thead>
                <tbody>{rows.map(row => {
                  const name = row.answers.name?.[0] || 'Check-in';
                  const sex = recordedSex(row);
                  function openRow(trigger: HTMLButtonElement) {
                    activeRow.current = trigger; setActionRow(null); setSelected(row); setMessage('');
                    recordLeaderActivity(api, 'review', row.id);
                  }
                  return <tr key={row.id}>
                    <td><input type="checkbox" aria-label={'Select ' + name} checked={selection.includes(row.id)}
                      onChange={event => setSelection(current => event.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))} /></td>
                    <td className="break-words"><button type="button" className="submission-name" onClick={event => openRow(event.currentTarget)}>{name}</button>
                      <span className="block text-xs text-slate-600 sm:hidden">{sex} · {submissionDate.format(new Date(row.submitted_at))}</span>
                      <span className="block text-xs text-slate-600 lg:hidden">{row.assigned_to || 'Unassigned'}{row.follow_up_on && ' · ' + row.follow_up_on}</span>
                    </td>
                    <td className="hidden sm:table-cell"><SexIcon sex={sex} /></td>
                    <td className="hidden whitespace-nowrap sm:table-cell">{submissionDate.format(new Date(row.submitted_at))}</td>
                    <td className="hidden lg:table-cell">{row.assigned_to || 'Unassigned'}{row.follow_up_on && <small className="block text-slate-600">Due {row.follow_up_on}</small>}</td>
                    <td><span className="submission-badge" data-status={row.status}>{row.status}</span>
                      {row.overdue && <span className="submission-badge" data-status="Overdue">Overdue</span>}</td>
                    <td className="submission-row-actions">
                      <button type="button" className="submission-more" aria-label={'Actions for ' + name} aria-expanded={actionRow === row.id}
                        onKeyDown={event => { if (event.key === 'Escape') setActionRow(null); }}
                        onClick={() => setActionRow(value => value === row.id ? null : row.id)}><MoreHorizontal size={19} /></button>
                      {actionRow === row.id && <button type="button" className="submission-row-menu" onClick={event => openRow(event.currentTarget.parentElement?.querySelector('button') ?? event.currentTarget)}>View details / follow-up</button>}
                    </td>
                  </tr>;
                })}</tbody>
              </table>
            ) : <p className="py-4 text-sm text-slate-600">No matching submissions.</p>}
            <div className="submission-pagination">
              <p>{loading ? 'Updating results…' : `Showing ${rows.length ? (page - 1) * size + 1 : 0}–${rows.length ? (page - 1) * size + rows.length : 0} of ${filteredTotal} submissions`}</p>
              <div><label>Rows <select value={size} onChange={event => { setSize(Number(event.target.value)); setPage(1); }}>
                {[10, 25, 50].map(value => <option key={value}>{value}</option>)}
              </select></label>
              <button type="button" aria-label="Previous page" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></button>
              {[...new Set([1, Math.max(1, page - 1), page, Math.min(pages, page + 1), pages])].sort((a, b) => a - b).map(value =>
                <button type="button" key={value} disabled={loading} aria-current={page === value ? 'page' : undefined} onClick={() => setPage(value)}>{value}</button>)}
              <button type="button" aria-label="Next page" disabled={loading || page >= pages} onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button></div>
            </div>
          </section>
        </div>}
        <Sheet open={Boolean(rows && view === 'submissions' && selected)} onOpenChange={open => {
          if (!open && !busy) {
            setSelected(null);
            setMessage('');
          }
        }}>
          <SheetContent className="review-check-in flex w-full flex-col gap-0 p-0 sm:max-w-2xl"
            onCloseAutoFocus={event => {
              const target = activeRow.current?.isConnected
                ? activeRow.current
                : queueControls.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
              if (target) {
                event.preventDefault();
                target.focus({ preventScroll: true });
              }
            }}>
            {selected && <>
              <header className="review-header">
                <span className="analytics-heading-icon"><ClipboardList size={23} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <SheetDescription>Review check-in</SheetDescription>
                  <SheetTitle className="break-words text-xl">{selected.answers.name?.[0] || 'Check-in'}</SheetTitle>
                  <div className="review-meta">
                    <time dateTime={selected.submitted_at}><CalendarDays size={14} aria-hidden="true" /> {submissionDate.format(new Date(selected.submitted_at))}</time>
                    <span className="review-status" data-status={selected.status}>{selected.status}</span>
                    {selected.overdue && <span className="review-status" data-status="Overdue">Overdue</span>}
                  </div>
                </div>
              </header>
              {message && <p role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-900">{message}</p>}
              <div key={selected.id} className="review-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <form id="check-in-follow-up" onSubmit={save} className="review-card">
                  <h3><CalendarDays size={19} aria-hidden="true" /> Follow-up</h3>
                  <div className="review-fields">
                    <label className="review-wide">Assigned leader<input name="assignedTo" maxLength={150} defaultValue={selected.assigned_to} placeholder="Unassigned" /></label>
                    <label>Follow-up date<input name="followUpOn" type="date" defaultValue={selected.follow_up_on ?? ''} /></label>
                    <label>Status<select name="status" defaultValue={selected.status}>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
                  </div>
                </form>
                {sections.map((section, index) => {
                  const Icon = [UserRound, GraduationCap, Layers][index];
                  return <section key={section.title} className="review-card" data-section={index}>
                    <h3><Icon size={19} aria-hidden="true" /> {section.title}</h3>
                    <dl className="review-answers">
                      {section.fields.map(field => {
                        const answers = selected.answers[field.name]?.filter(answer => answer.trim()) ?? [];
                        return <div key={field.name} className={field.name === 'consent' || field.type === 'textarea' || field.type === 'checks' ? 'review-wide' : undefined}>
                          <dt>{field.label}</dt>
                          <dd>{answers.length === 0 ? <span className="text-slate-500">No answer</span> : answers.length === 1 ? answers[0] :
                            <ul className="list-disc pl-4">{answers.map((answer, index) => <li key={index}>{answer}</li>)}</ul>}</dd>
                        </div>;
                      })}
                    </dl>
                  </section>;
                })}
                <FollowUpHistory api={api} checkInId={selected.id} />
              </div>
              <footer className="review-footer">
                <button type="button" className="submission-button" disabled={busy} onClick={() => {
                  setSelected(null);
                  setMessage('');
                }}>Cancel</button>
                <button className="submission-button submission-button--primary" disabled={busy} type="submit" form="check-in-follow-up">
                  <CircleCheck size={16} aria-hidden="true" /> {busy ? 'Saving…' : 'Save follow-up'}
                </button>
              </footer>
            </>}
          </SheetContent>
        </Sheet>
      </div>
    </main>
  );
}
