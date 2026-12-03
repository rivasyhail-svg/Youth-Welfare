import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BarChart3, Award, ArrowRight, BookOpen, BookOpenCheck, BriefcaseBusiness, CalendarCheck, CalendarDays, ChevronDown, CircleCheck, CircleX, Download, Eye, Flag, GraduationCap, Handshake, Layers, Map as MapIcon, Trophy, Maximize2, Printer, ShieldCheck, ShieldAlert, List, TrendingUp, Target, TriangleAlert, UserRound, UsersRound } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { downloadLeaderCsv, printLeaderReport, recordLeaderActivity, type ReportTable } from '@/lib/leader-export';
import { sections } from '@/lib/check-in-fields';

type Summary = {
  total: number;
  period?: { from: string | null; through: string | null };
  education?: { field: string; notApplicable: number; conflicts: number }[];
  months?: { month: string; count: number }[];
  consentDates?: { date: string; count: number }[];
  verifiedConsent?: number;
  counts: { field: string; option: string | null; subtotal: boolean; count: number }[];
};

const formatPercent = new Intl.NumberFormat('en-PH', {
  style: 'percent',
  maximumFractionDigits: 1,
});

const monthFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', timeZone: 'UTC' });

const fullMonthFormat = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const chartColors = ['#7445DC', '#477AE8', '#09A3B3', '#079A90', '#EE9B35', '#DB2777', '#EF4444', '#6366F1'];

type Option = { label: string; count: number };

function questionCounts(summary: Summary, name: string, labels: string[]) {
  const counts = summary.counts.filter(row => row.field === name);
  const answered = counts.find(row => row.subtotal)?.count ?? 0;
  const options = labels.map(label => ({
    label, count: counts.find(row => !row.subtotal && row.option === label)?.count ?? 0,
  }));
  const declined = counts.find(row => row.option === 'Explicitly declined consent');
  if (declined) options.push({ label: 'Explicitly declined consent', count: declined.count });
  const previous = counts.find(row => !row.subtotal && row.option === null);
  if (previous) options.push({ label: 'Other answers from previous forms', count: previous.count });
  const education = summary.education?.find(row => row.field === name);
  const notApplicable = education?.notApplicable ?? 0;
  return { answered, options, notApplicable, skipped: summary.total - answered - notApplicable, conflicts: education?.conflicts ?? 0 };
}

function exportSummary(api: string, summary: Summary, scope: AnalyticsSection | 'all', format: 'csv' | 'pdf', period: string) {
  const tables: ReportTable[] = [];
  const total = summary.total;
  const percent = (count: number, denominator = total) => formatPercent.format(denominator ? count / denominator : 0);
  if (scope === 'Overview' || scope === 'all') {
    const answered = questionCounts(summary, 'consent', []).answered;
    tables.push({ group: 'Overview', title: 'Response totals', columns: ['Metric', 'Value'], rows: [
      ['Total responses', total], ['Consent answered', answered], ['Consent skipped', total - answered], ['Answer coverage', percent(answered)],
    ] }, { group: 'Overview', title: 'Monthly check-ins', columns: ['Month', 'Check-ins'],
      rows: (summary.months ?? []).map(({ month, count }) => [month, count]) });
  }
  for (const section of sections) {
    const name = sectionNames[section.title];
    if (scope !== name && scope !== 'all') continue;
    if (name === 'Consent / Privacy') {
      const verified = summary.verifiedConsent ?? 0;
      tables.push({ group: name, title: 'Consent verification', columns: ['Metric', 'Count', 'Share of respondents'], rows: [
        ['Total respondents', total, percent(total)], ['Verified consent', verified, percent(verified)],
        ['Consent not verified', total - verified, percent(total - verified)],
      ] });
    }
    for (const field of section.fields) {
      if (!field.options) continue;
      const { answered, options, skipped, notApplicable, conflicts } = questionCounts(summary, field.name, field.options);
      const allRespondents = ['sex', 'consent', 'lcsolEnrolled'].includes(field.name);
      tables.push({ group: name, title: field.label, columns: ['Answer option', 'Count', 'Share'],
        note: `${answered} answered · ${skipped} skipped · ${notApplicable} not applicable. Answer shares use ${allRespondents ? 'all respondents' : 'answered submissions'}. Skipped and N/A shares use all respondents.`
          + (field.type === 'checks' && field.options.length > 1 ? ' Multiple selections allowed.' : '')
          + (conflicts ? ` ${conflicts} answered outside the expected school-status group.` : ''),
        rows: [...options.map(({ label, count }) => [label, count, percent(count, allRespondents ? total : answered)]),
          ['Skipped', skipped, percent(skipped)], ['Not applicable', notApplicable, percent(notApplicable)]],
      });
    }
    if (name === 'Consent / Privacy') tables.push({
      group: name, title: 'Consent responses by submission date', columns: ['Date', 'Responses'],
      rows: [...(summary.consentDates ?? [])].sort((a, b) => a.date.localeCompare(b.date)).map(({ date, count }) => [date, count]),
    });
  }
  const title = scope === 'all' ? 'Response Analytics · All Sections' : scope;
  recordLeaderActivity(api, 'analyticsExport');
  if (format === 'pdf') {
    printLeaderReport(title, `${period} · Manila time · ${total} responses`, tables);
  } else {
    const filename = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
    downloadLeaderCsv('lifegen-' + filename, ['Report', 'Section', 'Metric or question', 'Entry', 'Value', 'Share', 'Period', 'Time zone', 'Notes'],
      tables.flatMap(table => table.rows.map(([label, value, share]) =>
        [title, table.group ?? 'Overview', table.title, label, value, share ?? '', period, 'Asia/Manila', table.note ?? ''])));
  }
}

function Coverage({ answered, skipped, notApplicable, total }: {
  answered: number; skipped: number; notApplicable: number; total: number;
}) {
  const parts = [
    { label: 'Answered', count: answered, color: '#7445DC' },
    { label: 'Skipped', count: skipped, color: '#94A3B8' },
    { label: 'Not applicable', count: notApplicable, color: '#cbd5e1' },
  ];
  let cumulative = 0;
  return <div className="coverage-strip">
    <div className="coverage-cells" aria-hidden="true">
      {parts.map(({ count, color, label }) => {
        const start = Math.round(cumulative * 20 / total);
        cumulative += count;
        return Array.from({ length: Math.round(cumulative * 20 / total) - start }, (_, i) => (
          <span key={label + i} style={{ backgroundColor: color }} />
        ));
      })}
    </div>
    <ul aria-label="Response coverage" className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
      {parts.map(({ label, count }) => <li key={label}>{label} <strong>{count}</strong> ({formatPercent.format(count / total)})</li>)}
    </ul>
  </div>;
}

function EducationCoverage({ answered, skipped, notApplicable, total, opportunities = total, caption = 'Current educational status question', onSelect }: {
  answered: number; skipped: number; notApplicable: number; total: number; opportunities?: number; caption?: string; onSelect?: SelectCategory;
}) {
  const share = opportunities ? answered / opportunities : 0;
  return <div className="education-coverage-body">
    <p className="text-xs text-slate-600">{caption}</p>
    <div className="education-coverage-viz">
      <button type="button" disabled={!onSelect || !answered} aria-label="View answered respondents" onClick={() => onSelect?.('Answered')} className="education-coverage-ring" style={{ backgroundImage: `conic-gradient(#7c3aed ${share * 100}%, #e5e7eb 0)` }}>
        <span className="grid place-content-center"><strong>{formatPercent.format(share)}</strong><small>Answered</small></span>
      </button>
      <dl>{[['Answered', answered, '#7c3aed'], ['Skipped', skipped, '#94a3b8'], ['Not applicable', notApplicable, '#cbd5e1']].map(([label, count, color]) =>
        <div key={label}><dt><span style={{ backgroundColor: String(color) }} />
          <button type="button" className="text-left hover:underline" disabled={!onSelect || !count || label === 'Not applicable'}
            onClick={() => onSelect?.(label === 'Skipped' ? 'Unanswered' : String(label))}>{label}</button></dt>
          <dd>{count} ({formatPercent.format(opportunities ? Number(count) / opportunities : 0)})</dd></div>)}</dl>
      <div className="education-coverage-total"><UsersRound size={21} aria-hidden="true" /><strong>{total}</strong><small>Total respondents</small></div>
    </div>
  </div>;
}

const stageLabels = ['Not yet|started', 'Cons.', 'Done|cons.', 'Pre-Enc.', 'Done|Enc.', 'Post-Enc.', 'Under-|cover', 'Done|under.', 'SOL 1', 'SOL 2', 'SOL 3', 'Completed'];
const stageIcons = [Flag, Layers, CircleCheck, UsersRound, Handshake, CalendarCheck, Eye, ShieldCheck, BookOpen, BookOpenCheck, GraduationCap, Award];

function JourneyMap({ stages, answered, onStage }: { stages: Option[]; answered: number; onStage: (stage: string) => void }) {
  const peak = Math.max(1, ...stages.map(stage => stage.count));
  const rate = (count: number) => formatPercent.format(answered ? count / answered : 0);
  return <div className="lcsol-journey">
    <p>Arrows show the configured stage order. Percentages use submissions that answered the stage question.</p>
    <ol className="journey-steps">
      {stages.map(({ label, count }, index) => {
        const Icon = stageIcons[index];
        return <li key={label}><button type="button" className={count ? count === peak ? 'journey-high' : 'journey-active' : undefined}
          onClick={() => onStage(label)} aria-label={`${label}: ${count} responses (${rate(count)}). View details`}>
          <Icon size={21} aria-hidden="true" /><span>{label}</span><strong>{count} ({rate(count)})</strong>
        </button>{index !== 5 && index !== 11 && <ArrowRight className="journey-arrow" size={14} aria-hidden="true" />}</li>;
      })}
    </ol>
    <svg className="journey-connector" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true">
      <path d="M 575 0 V 9 Q 575 18 565 18 H 35 Q 25 18 25 28 V 37 M 21 33 L 25 37 L 29 33" fill="none" stroke="currentColor" />
    </svg>
    <div className="journey-breakdown"><h5>Stage breakdown</h5><ul>
      {stages.map(({ label, count }) => <li key={label} data-active={count > 0}>{label}: <strong>{count} ({rate(count)})</strong></li>)}
    </ul></div>
  </div>;
}

type StageRows = { rows: { name: string | null; submitted_at: string }[]; limited: boolean };

type Drilldown = { title: string; field?: string; option?: string; bucketFrom?: string; bucketThrough?: string };
type SelectCategory = (label: string) => void;

function selectDate(key: string, month: boolean) {
  const date = new Date(key + 'T00:00:00Z');
  if (month) date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return { bucketFrom: key, bucketThrough: date.toISOString().slice(0, 10) };
}

function ChartRespondents({ api, query, target }: { api: string; query: string; target: Drilldown }) {
  const [result, setResult] = useState<StageRows | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams(query);
    params.set('action', 'respondents');
    const { title: _title, ...filters } = target;
    for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value);
    async function load() {
      try {
        const response = await fetch(api + '?' + params, { signal: controller.signal, cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Could not load respondents.');
        if (!controller.signal.aborted) setResult(data);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load respondents.');
      }
    }
    void load();
    return () => controller.abort();
  }, [api, query, target]);

  if (error) return <p role="alert">{error}</p>;
  if (!result) return <p role="status">Loading respondents…</p>;
  if (!result.rows.length) return <p>No respondents match this chart selection.</p>;
  return <div>{result.limited && <p className="text-sm">Showing the 100 most recent submissions.</p>}
    <ul className="divide-y divide-slate-200">
      {result.rows.map((row, index) => <li key={index} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
        <span>{row.name || 'Name unavailable'}</span>
        <time dateTime={row.submitted_at}>{new Date(row.submitted_at).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila' })}</time>
      </li>)}
    </ul>
  </div>;
}

function CoverageRespondents({ api, query, option }: { api: string; query: string; option?: string }) {
  const targets = useMemo(() => [
    { title: 'Enrollment', field: 'lcsolEnrolled', option },
    { title: 'Current stage', field: 'lcsolStatus', option },
  ], [option]);
  return <div className="space-y-3">
    {targets.map(target => <section key={target.field}>
      <h3 className="font-semibold">{target.title}</h3>
      <ChartRespondents key={query + option} api={api} query={query} target={target} />
    </section>)}
  </div>;
}

function ResponseChart({ field, options, answered, total, inspect = false, onSelect }:  {
  field: string;
  options: Option[];
  inspect?: boolean;
  onSelect?: SelectCategory;
  answered: number;
  total: number;
}) {
  const schoolLabels: Record<string, string> = {
    'Currently studying': 'Studying',
    'Out-of-school youth/stopped schooling': 'Out of school',
    'Currently in ALS': 'ALS',
    'Working Student': 'Working student',
    Graduated: 'Graduated',
  };
  const enrollmentOptions = field === 'lcsolEnrolled' ? [...options, { label: 'Unanswered', count: total - answered }] : options;
  const denominator = field === 'lcsolEnrolled' ? total : answered;
  const points = enrollmentOptions.map(({ label, count }, index) => ({
    key: String(index + 1),
    axisLabel: field === 'grade' ? label.replace(/^(Elementary|Junior High School|Senior High School) - Grade /, 'G')
      .replace(/^(First|Second|Third|Fourth) Year College$/, (_, year) => ({ First: 'C1', Second: 'C2', Third: 'C3', Fourth: 'C4' }[year] ?? year))
      .replace('ALS - Junior High', 'ALS-J').replace('ALS - Senior High', 'ALS-S')
      .replace('TESDA/Vocational', 'TESDA').replace('Other answers from previous forms', 'Other') : String(index + 1),
    optionNumber: index + 1, label, name: label, count, share: denominator ? count / denominator : 0,
    fill: count ? (field === 'schoolStatus' ? ['#7c3aed', '#2563eb', '#0891b2', '#079a90', '#ee9b35'][index] : undefined) ?? chartColors[index % chartColors.length] : '#a8afbd',
  }));
  if (field === 'lcsolStatus' || field === 'lcsolEnrolled') {
    points.forEach((point, index) => {
      if (field === 'lcsolStatus') point.axisLabel = stageLabels[index] ?? 'Other';
      if (point.count) point.fill = field === 'lcsolEnrolled'
        ? ['#7c3aed', '#f59e0b'][index] ?? '#94a3b8'
        : ['#7c3aed', '#8b5cf6', '#a78bfa'][index % 3];
    });
  }
  const nonzero = points.filter(point => point.count > 0);
  const distributionTotal = points.reduce((sum, point) => sum + point.count, 0);
  const clickPoint = (label: string) => onSelect?.(label);
  const tooltip = <Tooltip cursor={{ fill: '#f1edf9' }} content={({ active, payload }) => {
    const point = payload?.[0]?.payload;
    return active && point && <div className="analytics-tooltip">
      <strong>{point.label}</strong><span>{point.count} · {formatPercent.format(point.share)}</span>
    </div>;
  }} />;
  const legend = (
    <ol className="space-y-1.5">
      {points.map(({ key, label, count, share, fill }) => (
        <li key={label} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-1.5 text-xs">
          <span aria-hidden="true" className={field === 'schoolStatus' || field === 'continueSchool' ? 'legend-color-dot' : 'rounded border-2 text-center font-semibold text-slate-900 tabular-nums'}
            style={field === 'schoolStatus' || field === 'continueSchool' ? { backgroundColor: fill } : { borderColor: fill }}>
            {field === 'schoolStatus' || field === 'continueSchool' ? '' : key}</span>
          <button type="button" className="text-left [overflow-wrap:anywhere] hover:underline" disabled={!onSelect || !count} onClick={() => clickPoint(label)} title={label}>
            {field === 'schoolStatus' ? schoolLabels[label] ?? label : label}
          </button>
          <span className="font-semibold tabular-nums">{count} ({formatPercent.format(share)})</span>
        </li>
      ))}
    </ol>
  );

  const shareAxis = <YAxis width={36} domain={[0, 1]} ticks={field === 'lcsolStatus' ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1]} tickFormatter={value => formatPercent.format(value)}
    tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#475569' }} />;
  const optionAxis = <XAxis dataKey="key" type="category" interval={0}
    tickFormatter={key => points[Number(key) - 1]?.axisLabel ?? key} tickLine={false} axisLine={false}
    height={field === 'lcsolStatus' ? 36 : 30}
    tick={field === 'lcsolStatus' ? ({ x, y, payload }) => (
      <text x={x} y={y + 10} textAnchor="middle" fontSize={10} fill="#475569">
        {(points[Number(payload.value) - 1]?.axisLabel ?? payload.value).split('|').map((line: string, index: number) =>
          <tspan key={line} x={x} dy={index === 0 ? 0 : 11}>{line}</tspan>)}
      </text>
    ) : { fontSize: 10, fill: '#475569' }} />;
  function plot() {
    switch (field) {
      case 'lcsolEnrolled':
      case 'sex':
      case 'schoolStatus':
        return <PieChart>
          <Pie data={nonzero} dataKey="count" nameKey="label" innerRadius="58%"
            outerRadius="88%" isAnimationActive={false} className="cursor-pointer" onClick={(_, index) => nonzero[index] && clickPoint(nonzero[index].label)}>
            {nonzero.map(point => <Cell key={point.key} fill={point.fill} />)}
          </Pie>
          {tooltip}
        </PieChart>;
      default:
        return <BarChart data={points} margin={{ top: 30, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e5e5ef" />{shareAxis}{optionAxis}{tooltip}
          <Bar dataKey="share" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} className="cursor-pointer" onClick={(_, index) => points[index]?.count > 0 && clickPoint(points[index].label)}>
            {points.map(point => <Cell key={point.key} fill={point.fill} />)}
            {(field === 'grade' || field === 'lcsolStatus') && <LabelList dataKey="optionNumber" content={props => {
              const point = points[Number(props.value) - 1];
              if (!point) return null;
              const x = Number(props.x) + Number(props.width) / 2;
              const y = Number(props.y);
              if (point.count === 0) return field === 'lcsolStatus'
                ? <circle cx={x} cy={y} r={2} fill="#a8afbd" /> : null;
              return <text x={x} y={y - 17} textAnchor="middle" fill="#111827" fontSize={11} fontWeight={700}>
                <tspan x={x}>{point.count}</tspan><tspan x={x} dy={12}>({formatPercent.format(point.share)})</tspan>
              </text>;
            }} />}
          </Bar>
        </BarChart>;
    }
  }

  return (
    <div className={['sex', 'schoolStatus', 'reasons', 'continueSchool', 'lcsolEnrolled'].includes(field) ? 'reference-chart-split' : undefined}>
      {field === 'stopped' ? (
        <ol className="education-timeline" aria-label="School departure categories">
          {points.map(({ key, label, count, share, fill }, index) => (
            <li key={key} className={index >= 4 ? 'timeline-uncertain' : undefined}
              title={`${label} · ${count} (${formatPercent.format(share)})`}>
              <button type="button" disabled={!count} className="font-bold hover:underline" onClick={() => clickPoint(label)} aria-label={`${label}, ${count} responses`}>{count}</button><small>({formatPercent.format(share)})</small>
              <span aria-hidden="true" style={{ backgroundColor: fill }} />
              <small>{label}</small>
            </li>
          ))}
        </ol>
      ) : field === 'reasons' ? (
        <div className="analytics-lollipops" aria-label="Reasons for stopping school">
          {points.map(({ key, label, count, share, fill }) => (
            <button key={key} type="button" disabled={!count} onClick={() => clickPoint(label)} className="analytics-lollipop cursor-pointer" title={`${label} · ${count} (${formatPercent.format(share)})`}
              style={{ '--share': `${share * 100}%`, '--point': fill } as React.CSSProperties}>
              <span className="analytics-stem block"><span /></span><small>{key}</small>
            </button>
          ))}
        </div>
      ) : field === 'continueSchool' ? (
        distributionTotal > 0 ? <figure className="waffle-distribution"><div className="analytics-waffle" aria-label="Distribution of willingness to continue studying">
          {points.flatMap(({ key, label, count, share, fill }, index) => {
            const previous = points.slice(0, index).reduce((sum, point) => sum + point.count, 0);
            const tiles = Math.round((previous + count) * 50 / distributionTotal) - Math.round(previous * 50 / distributionTotal);
            return Array.from({ length: tiles }, (_, i) => <button type="button" tabIndex={-1} key={key + ':' + i} className="cursor-pointer rounded-sm" onClick={() => clickPoint(label)} style={{ backgroundColor: fill }}
              title={`${label} · ${count} (${formatPercent.format(share)})`} />);
          })}
        </div><figcaption className="text-center text-xs text-slate-600">Each square represents 2% of the distribution.</figcaption></figure> : <p className="text-xs text-slate-600">No answers for this question.</p>
      ) : field === 'lcsolEnrolled' && distributionTotal > total ? (
        <p className="text-xs text-slate-600">Multiple enrollment answers were recorded on some submissions.</p>
      ) : answered === 0 && (field === 'sex' || field === 'schoolStatus') ? (
        <p className="mb-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">No answers for this question.</p>
      ) : (
        <div aria-hidden="true" className={`analytics-graphic relative h-36 w-full ${field === 'grade' ? 'education-grade-plot' : ''}`}>
          <ResponsiveContainer width="100%" height="100%">{plot()}</ResponsiveContainer>
          {(field === 'sex' || field === 'schoolStatus' || field === 'lcsolEnrolled') && <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <strong className="text-xl tabular-nums">{field === 'lcsolEnrolled' ? total : answered}</strong><span className="text-xs">{field === 'lcsolEnrolled' ? 'Submissions' : 'Responses'}</span>
          </div>}
        </div>
      )}
      {(field !== 'lcsolStatus' || inspect) && (field !== 'stopped' || inspect) && (field !== 'grade' || inspect) && legend}

    </div>
  );
}

function privacyOptions(summary: Summary, field: 'consent' | 'sex') {
  const question = sections[0].fields.find(item => item.name === field);
  const counts = questionCounts(summary, field, question?.options ?? []);
  return {
    ...counts,
    points: [...counts.options.map(({ label, count }, index) => ({
      label, count,
      color: !count ? '#94a3b8' : label === 'Other answers from previous forms' ? '#d97706'
        : label === 'Explicitly declined consent' ? '#e11d48'
        : field === 'consent' ? '#059669' : ['#7c3aed', '#3b82f6'][index] ?? '#0891b2',
    })), { label: 'Unanswered', count: counts.skipped, color: '#cbd5e1' }],
  };
}

function PrivacyLegend({ points, total, onSelect }: { points: ReturnType<typeof privacyOptions>['points']; total: number; onSelect?: SelectCategory }) {
  return <ol className="privacy-legend">{points.map(({ label, count, color }, index) =>
    <li key={label}><span aria-hidden="true" style={{ borderColor: color }}>{index + 1}</span>
      <button type="button" className="text-left hover:underline" disabled={!onSelect || !count} onClick={() => onSelect?.(label)}>{label}</button><strong>{count} ({formatPercent.format(total ? count / total : 0)})</strong></li>)}</ol>;
}

function PrivacyDonut({ summary, field, onSelect }: { summary: Summary; field: 'consent' | 'sex'; onSelect: SelectCategory }) {
  const { answered, skipped, notApplicable, points } = privacyOptions(summary, field);
  const percent = (count: number) => formatPercent.format(summary.total ? count / summary.total : 0);
  const overlap = points.reduce((sum, option) => sum + option.count, 0) !== summary.total;
  const data = field === 'consent'
    ? [{ label: 'Answered', count: answered, color: '#7c3aed' }, { label: 'Unanswered', count: skipped, color: '#cbd5e1' }]
    : points;
  return <>
    <p className="privacy-meta">Answered {answered} ({percent(answered)}) · Skipped {skipped} ({percent(skipped)}) · N/A {notApplicable} ({percent(notApplicable)})</p>
    <div className="privacy-donut-body">
      {field === 'sex' && overlap ? <p className="privacy-meta">Some submissions contain multiple sex categories. Counts are shown in the legend.</p> :
        <div className="privacy-ring">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <PieChart><Pie data={summary.total ? data.filter(item => item.count > 0) : [{ label: 'No submissions', count: 1, color: '#e2e8f0' }]}
              dataKey="count" nameKey="label" innerRadius="70%" outerRadius="96%" startAngle={90} endAngle={-270} isAnimationActive={false} className="cursor-pointer"
              onClick={(_, index) => { const point = data.filter(item => item.count > 0)[index]; if (point) onSelect(point.label); }}>
              {(summary.total ? data.filter(item => item.count > 0) : [{ label: 'No submissions', color: '#e2e8f0' }])
                .map(item => <Cell key={item.label} fill={item.color} />)}
            </Pie>{summary.total > 0 && <Tooltip formatter={(value, name) => [`${value} (${percent(Number(value))})`, name]} />}</PieChart>
          </ResponsiveContainer>
          <div className="privacy-ring-center">
            <strong>{field === 'consent' ? percent(answered) : answered}</strong>
            <span>{field === 'consent' ? 'Answer Coverage' : 'Responses'}</span>
          </div>
        </div>}
      <PrivacyLegend points={points} total={summary.total} onSelect={onSelect} />
    </div>
  </>;
}

const trendDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const trendMonth = new Intl.DateTimeFormat('en-PH', { month: 'short', year: '2-digit', timeZone: 'UTC' });

function ConsentTrend({ summary, onSelect }: { summary: Summary; onSelect: (target: Drilldown) => void }) {
  const [range, setRange] = useState('10');
  const records = summary.consentDates ?? [];
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const end = new Date(Math.min(Date.parse(summary.period?.through ?? today), Date.parse(today)));
  const monthly = range === 'year' || range === 'all';
  const start = range === 'year' ? `${today.slice(0, 4)}-01-01`
    : range === 'all' ? records.reduce((first, row) => row.date < first ? row.date : first, today)
    : new Date(end.getTime() - (Number(range) - 1) * 86400000).toISOString().slice(0, 10);
  const first = [start, summary.period?.from ?? start].sort().at(-1)!;
  const last = end.toISOString().slice(0, 10);
  const bucket = (date: string) => monthly ? date.slice(0, 7) + '-01' : date;
  const totals = new Map<string, number>();
  for (const row of records) {
    if (row.date >= first && row.date <= last) totals.set(bucket(row.date), (totals.get(bucket(row.date)) ?? 0) + row.count);
  }
  const points = [];
  for (const date = new Date(bucket(first)); totals.size && date <= end;) {
    const key = date.toISOString().slice(0, 10);
    points.push({ key, label: (monthly ? trendMonth : trendDate).format(date), count: totals.get(key) ?? 0 });
    if (monthly) date.setUTCMonth(date.getUTCMonth() + 1);
    else date.setUTCDate(date.getUTCDate() + 1);
  }
  function choosePoint(point: typeof points[number] | undefined) {
    if (!point?.count) return;
    const dates = selectDate(point.key, monthly);
    onSelect({ title: `Consent responses · ${point.label}`, field: 'consent', option: 'Answered',
      bucketFrom: dates.bucketFrom < first ? first : dates.bucketFrom,
      bucketThrough: dates.bucketThrough > last ? last : dates.bucketThrough });
  }
  return <article className="analytics-question privacy-trend">
    <header><h3><TrendingUp size={22} /> Consent Responses Over Time</h3>
      <label className="analytics-toolbar-field"><CalendarDays size={16} /><span className="sr-only">Consent trend date range</span>
        <select value={range} onChange={event => setRange(event.target.value)}>
          {['7', '10', '30', '90'].map(days => <option key={days} value={days}>Last {days} days</option>)}
          <option value="year">This year</option><option value="all">All time</option>
        </select>
      </label>
    </header>
    <p className="privacy-meta">Consent-question responses by submission date · Manila time</p>
    {points.length ? <>
      <div className="privacy-trend-plot"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={points} className="cursor-pointer" margin={{ top: 8, right: 14, left: 0, bottom: 0 }} onClick={event => choosePoint(points[event?.activeTooltipIndex ?? -1])}>
          <CartesianGrid vertical={false} stroke="#e5e5ef" />
          <XAxis dataKey="label" minTickGap={22} tick={{ fontSize: 11 }} />
          <YAxis width={30} allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip formatter={value => [value, 'Consent responses']} />
          <Area type="linear" dataKey="count" stroke="#7c3aed" strokeWidth={2} fill="#ede9fe"
            dot={points.length <= 31 ? { r: 3, fill: '#fff', strokeWidth: 2 } : false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer></div>
      <details className="text-xs text-slate-600"><summary className="cursor-pointer">Trend data</summary>
        <ul className="mt-1 grid max-h-40 grid-cols-2 gap-1 overflow-auto">{points.map(point => <li key={point.key}>
          <button type="button" disabled={!point.count} className="hover:underline" onClick={() => choosePoint(point)}>{point.label}: {point.count}</button>
        </li>)}</ul>
      </details>
    </> : <p className="privacy-empty">No consent-question responses in this date range.</p>}
  </article>;
}

export type AnalyticsSection = 'Overview' | 'Consent / Privacy' | 'Educational Status' | 'LCSOL Progress';

const sectionNames: Record<string, AnalyticsSection> = {
  'Personal information': 'Consent / Privacy',
  'Educational status': 'Educational Status',
  'LCSOL progress': 'LCSOL Progress',
};

export default function ResponsesSummary({ api, activeSection, exportScope }: {
  api: string; activeSection: AnalyticsSection; exportScope?: AnalyticsSection | 'all';
}) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [collapsed, setCollapsed] = useState<AnalyticsSection | null>(null);
  const viewRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = viewRef.current?.animate(
      [{ opacity: 0.55, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 200, easing: 'ease-out' },
    );
    return () => animation?.cancel();
  }, [activeSection]);
  const inspectionTrigger = useRef<HTMLButtonElement | null>(null);
  const [drilldown, setDrilldown] = useState<Drilldown | null>(null);
  function openDrilldown(target: Drilldown) {
    if (!inspectionField) inspectionTrigger.current = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
    setInspectionField(null);
    setSelectedStage(null);
    setDrilldown(target);
  }
  const chooseCategory = (field: string) => (option: string) => openDrilldown({ title: option, field, option });
  const [selectedStage, setSelectedStage] = useState<Option | null>(null);
  const stageDrilldown = useMemo(() => selectedStage && ({ title: selectedStage.label, field: 'lcsolStatus', option: selectedStage.label }), [selectedStage]);
  const [inspectionField, setInspectionField] = useState<string | null>(null);
  const [range, setRange] = useState('all');
  const [customEdited, setCustomEdited] = useState(false);
  const [query, setQuery] = useState('range=all');

  function applyRange(params: URLSearchParams) {
    setSummary(null);
    setError('');
    setQuery(params.toString());
    setRevision(current => current + 1);
  }

  function applyCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const start = String(data.get('start'));
    const end = String(data.get('end'));
    if (start > end) {
      setError('The end date must be on or after the start date.');
      return;
    }
    setCustomEdited(false);
    applyRange(new URLSearchParams({ range: 'custom', start, end }));
  }

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(api + '?action=summary&' + query, {
          cache: 'no-store', signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (!controller.signal.aborted) setSummary(result);
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error instanceof Error ? error.message : 'Could not load the summary.');
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [api, query, revision]);

  const activeParams = new URLSearchParams(query);
  const appliedRange = activeParams.get('range');
  const datesPending = range === 'custom' && (appliedRange !== 'custom' || customEdited);
  const exportPeriod = summary?.period?.from && summary.period.through
    ? summary.period.from + ' to ' + summary.period.through : 'All time';
  const appliedLabel = appliedRange === 'custom'
    ? activeParams.get('start') + ' to ' + activeParams.get('end')
    : appliedRange === 'current' ? 'This Month' : appliedRange === 'previous' ? 'Last Month' : 'All Time';
  const months = (summary?.months ?? []).map(({ month, count }) => {
    const date = new Date(month + '-01T00:00:00Z');
    return { month, count, label: monthFormat.format(date), fullLabel: fullMonthFormat.format(date) };
  });

  const school = sections[1].fields.find(field => field.name === 'schoolStatus');
  const schoolCoverage = summary ? questionCounts(summary, 'schoolStatus', school?.options ?? []) : null;
  const coverageOpen = inspectionField === 'educationCoverage' && Boolean(schoolCoverage);
  const lcsol = sections.find(section => section.title === 'LCSOL progress');
  const stageOptions = lcsol?.fields.find(field => field.name === 'lcsolStatus')?.options ?? [];
  const enrollment = summary ? questionCounts(summary, 'lcsolEnrolled', ['Yes', 'No']) : null;
  const stageCounts = summary ? questionCounts(summary, 'lcsolStatus', stageOptions) : null;
  const orderedStages = stageCounts?.options.slice(0, stageOptions.length) ?? [];
  const activeStages = orderedStages.filter(stage => stage.count > 0);
  const highestStage = activeStages.filter(stage => stage.label !== stageOptions[0]).at(-1);
  const completed = orderedStages.at(-1)?.count ?? 0;
  const lcsolCoverage = summary && enrollment && stageCounts ? {
    answered: enrollment.answered + stageCounts.answered,
    skipped: enrollment.skipped + stageCounts.skipped,
    notApplicable: enrollment.notApplicable + stageCounts.notApplicable,
    total: summary.total,
    opportunities: 2 * summary.total,
    caption: 'Enrollment and current stage · two questions per submission',
  } : null;
  const journeyOpen = inspectionField === 'lcsolJourney';
  const lcsolCoverageOpen = inspectionField === 'lcsolCoverage' && Boolean(lcsolCoverage);
  function openInspection(event: React.MouseEvent<HTMLButtonElement>, field: string) {
    inspectionTrigger.current = event.currentTarget;
    setInspectionField(field);
  }
  const inspected = sections.flatMap(section => section.fields).find(field => field.name === inspectionField);
  const inspection = summary && inspected?.options ? questionCounts(summary, inspected.name, inspected.options) : null;
  const sectionCollapsed = collapsed === activeSection;
  const consentAnswered = summary?.counts.find(row => row.field === 'consent' && row.subtotal)?.count ?? 0;
  const isPrivacy = activeSection === 'Consent / Privacy';
  const consentVerified = summary?.verifiedConsent ?? 0;
  const consentShare = summary?.total ? consentAnswered / summary.total : 0;

  return (
    <section ref={viewRef} aria-labelledby="responses-summary" className={`analytics-report ${isPrivacy ? 'privacy-reference' : ''} min-w-0 space-y-4 text-slate-900 ${activeSection === 'Educational Status' ? 'education-reference' : ''} ${activeSection === 'LCSOL Progress' ? 'lcsol-reference' : ''}`}>
      <div className="hidden print:block">
        <p className="text-sm font-semibold">LifeGen Youth Welfare</p>
        <h2 className="text-xl font-bold">Youth Welfare Check-in Report</h2>
        <p className="text-sm">
          Reporting period · {summary?.period?.from && summary.period.through
            ? summary.period.from + ' to ' + summary.period.through
            : appliedLabel} · Manila time
        </p>
        {summary && <p className="mt-1 text-sm"><strong>{summary.total}</strong> {summary.total === 1 ? 'submission' : 'submissions'} received</p>}
        <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-700">
          Percentages use the number of submissions that answered each question. Respondents could select multiple options on some questions, so their percentages can exceed 100% when added together.
        </p>
      </div>
      <div className="analytics-heading flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <span className="analytics-heading-icon"><BarChart3 size={23} aria-hidden="true" /></span>
          <div><h2 id="responses-summary" className="text-2xl font-bold tracking-tight md:text-4xl">{exportScope ? 'Analytics files' : activeSection}</h2>
          </div>
        </div>
      </div>
      <div className="analytics-toolbar print:hidden">

        <label className="analytics-toolbar-field">
          <CalendarDays size={18} aria-hidden="true" /><span className="sr-only">Submission dates</span>
          <select value={range} className="min-h-8 rounded-md border border-slate-300 bg-white px-2 text-sm"
            onChange={event => {
              const value = event.target.value;
              setRange(value);
              setError('');
              if (value !== 'custom') applyRange(new URLSearchParams({ range: value }));
            }}>
            <option value="all">All Time</option>
            <option value="current">This Month</option>
            <option value="previous">Last Month</option>
            <option value="custom">Custom Range</option>
          </select>
        </label>
        {range === 'custom' && <form onSubmit={applyCustom} onChange={() => setCustomEdited(true)} className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-xs font-semibold text-slate-700">
            Start date <input type="date" name="start" required defaultValue={activeParams.get('start') ?? ''} className="min-h-8 rounded-md border border-slate-300 px-2 text-sm" />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-slate-700">
            End date <input type="date" name="end" required defaultValue={activeParams.get('end') ?? ''} className="min-h-8 rounded-md border border-slate-300 px-2 text-sm" />
          </label>
          <button type="submit" className="min-h-8 rounded-md bg-[#24543f] px-3 text-xs font-semibold text-white">Apply dates</button>
        </form>}
        {exportScope && <>
          <button type="button" className="submission-button" disabled={!summary || Boolean(error) || datesPending}
            onClick={() => summary && exportSummary(api, summary, exportScope, 'csv', exportPeriod)}><Download size={16} /> Download CSV</button>
          <button type="button" className="submission-button" disabled={!summary || Boolean(error) || datesPending}
            onClick={() => summary && exportSummary(api, summary, exportScope, 'pdf', exportPeriod)}><Printer size={16} /> Print / Save PDF</button>
        </>}
      </div>
      {error && <p role="alert">{error}</p>}
      {!summary && !error && <p role="status">Loading response summary…</p>}
      {summary?.total === 0 && <p>{query === 'range=all' ? 'Responses will appear here after the first check-in.' : 'No responses in the selected date range.'}</p>}
      {exportScope && datesPending && <p role="status" className="text-sm text-slate-600">Apply your custom dates before exporting.</p>}
      {exportScope && summary && !datesPending && <p className="text-sm text-slate-600">{summary.total} responses · {appliedLabel} · Manila time</p>}
      {!exportScope && <>
      {isPrivacy && !summary && !error && <div className="privacy-grid print:hidden" aria-hidden="true">
        <div className="privacy-skeleton" /><div className="privacy-skeleton" />
      </div>}
      {isPrivacy && summary && <div className="privacy-layout print:hidden">
        <dl className="privacy-kpis">
          {[
            { label: 'Total Respondents', value: summary.total, Icon: UsersRound, color: '#6d28d9', background: '#f0e8fc' },
            { label: 'Verified Consent', value: consentVerified, rate: true, Icon: CircleCheck, color: '#047857', background: '#e7f8ef' },
            { label: 'Consent Not Verified', value: summary.total - consentVerified, rate: true, Icon: ShieldAlert, color: '#a94b08', background: '#fff1e5' },
            { label: 'Answer Coverage', value: formatPercent.format(consentShare), Icon: ShieldCheck, color: '#1d4ed8', background: '#e8f1fc' },
          ].map(({ label, value, rate, Icon, color, background }) => <div key={label} style={{ '--privacy-color': color, background } as React.CSSProperties}>
            <span><Icon size={24} aria-hidden="true" /></span><div><dt>{label}</dt><dd>{value}
              {rate && <small> ({formatPercent.format(summary.total ? Number(value) / summary.total : 0)})</small>}</dd></div>
          </div>)}
        </dl>
        <div className="privacy-grid">
          {(['consent', 'sex'] as const).map(field => {
            const title = field === 'consent' ? 'Consent / Privacy' : 'Sex';
            const Icon = field === 'consent' ? ShieldCheck : UsersRound;
            return <article key={field} className="analytics-question">
              <h3><Icon size={24} aria-hidden="true" /> {title}</h3>
              <div className="analytics-card-actions"><button type="button" aria-label={`Inspect chart: ${title}`}
                onClick={event => openInspection(event, field)}><Maximize2 size={15} /></button></div>
              <PrivacyDonut summary={summary} field={field} onSelect={chooseCategory(field)} />
            </article>;
          })}
          <ConsentTrend summary={summary} onSelect={openDrilldown} />
          <article className="analytics-question privacy-details">
            <h3><List size={22} aria-hidden="true" /> Response Details</h3>
            <PrivacyLegend points={privacyOptions(summary, 'consent').points} total={summary.total} onSelect={chooseCategory('consent')} />
            <p className="privacy-meta">Historical responses require verification before they can be counted as explicit consent.</p>
          </article>
        </div>
      </div>}
      {summary && activeSection === 'Overview' && (
        <dl className="analytics-metrics grid grid-cols-2 gap-3 xl:grid-cols-4 print:hidden" aria-label="Response totals and consent answer coverage">
          {[
            { label: 'Total Responses', value: summary.total, Icon: UsersRound, tone: 'violet' },
            { label: 'Consent Answered', value: consentAnswered, rate: consentShare, Icon: CircleCheck, tone: 'mint' },
            { label: 'Consent Skipped', value: summary.total - consentAnswered, rate: summary.total ? 1 - consentShare : 0, Icon: CircleX, tone: 'pink' },
            { label: 'Answer Coverage', value: formatPercent.format(consentShare), Icon: BarChart3, tone: 'blue' },
          ].map(({ label, value, rate, Icon, tone }) => (
            <div key={label} className={`analytics-metric analytics-metric--${tone}`}>
              <span className="analytics-metric-icon"><Icon size={24} aria-hidden="true" /></span>
              <div><dt className="text-xs font-semibold md:text-sm">{label}</dt>
                <dd className="text-xl font-bold tabular-nums md:text-3xl">{value}
                  {rate !== undefined && <span className="ml-1 text-sm">({formatPercent.format(rate)})</span>}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      )}
      {summary && schoolCoverage && activeSection === 'Educational Status' && (
        <dl className="education-kpis print:hidden">{schoolCoverage.options.slice(0, 5).map(({ label, count }, index) => {
          const Icon = [GraduationCap, BookOpen, UserRound, BriefcaseBusiness, Award][index];
          return <div key={label} style={{ '--point': ['#7c3aed', '#2563eb', '#0891b2', '#079a90', '#b45309'][index] } as React.CSSProperties}>
            <span className="education-kpi-icon"><Icon size={22} aria-hidden="true" /></span>
            <div><dt>{['Studying', 'Out of school', 'ALS', 'Working students', 'Graduated'][index]}</dt>
              <dd>{count}</dd><span className="text-xs text-slate-600">{formatPercent.format(summary.total ? count / summary.total : 0)} of respondents</span>
            </div>
          </div>;
        })}</dl>
      )}
      {activeSection === 'LCSOL Progress' && summary && enrollment && stageCounts && <dl className="education-kpis lcsol-kpis print:hidden">
        {[
          { label: 'Enrolled', Icon: UsersRound, value: enrollment.options[0].count, rate: enrollment.answered, color: '#7c3aed', hint: 'Yes responses divided by submissions that answered enrollment.' },
          { label: 'Not enrolled', Icon: UserRound, value: enrollment.options[1].count, rate: enrollment.answered, color: '#2563eb', hint: 'No responses divided by submissions that answered enrollment.' },
          { label: 'Active stages', Icon: Layers, value: activeStages.length, color: '#047857', hint: 'Configured stage categories with at least one response.' },
          { label: 'Highest stage reached', Icon: Trophy, value: highestStage?.label ?? '—', color: '#b45309', hint: 'Furthest configured stage reported in the selected dates.' },
          { label: 'Completed', Icon: Award, value: completed, rate: stageCounts.answered, color: '#be123c', hint: 'Graduate / Completed responses divided by submissions that answered the stage question.' },
        ].map(({ label, Icon, value, rate, color, hint }) => (
          <div key={label} tabIndex={0} title={hint} aria-label={`${label}. ${hint}`} style={{ '--point': color } as React.CSSProperties}>
            <span className="education-kpi-icon"><Icon size={22} aria-hidden="true" /></span>
            <div><dt>{label}</dt><dd>{value}{rate !== undefined && <span className="ml-1">({formatPercent.format(rate ? Number(value) / rate : 0)})</span>}</dd></div>
          </div>
        ))}
      </dl>}
      {summary && summary.total > 0 && sections.map(section => {
        const printsHere = activeSection === sectionNames[section.title];
        const isVisible = !isPrivacy && activeSection === sectionNames[section.title];
        const fields = section.fields.flatMap(field => field.options ? [{ ...field, options: field.options }] : []);
        return (
          <div key={section.title} className={`analytics-group ${section.title === 'Personal information' ? 'analytics-personal' : ''} ${isVisible ? '' : printsHere ? 'hidden print:block' : 'hidden'}`}>
            <h3 className="print:hidden">
              <button type="button" aria-expanded={!sectionCollapsed} aria-controls={`analytics-panel-${sectionNames[section.title].split(' ')[0]}`}
                className="analytics-panel-heading w-full justify-between text-left"
                onClick={() => setCollapsed(value => value === activeSection ? null : activeSection)}>
                {sectionNames[section.title]}
                <ChevronDown size={18} className={sectionCollapsed ? '' : 'rotate-180'} aria-hidden="true" />
              </button>
            </h3>
            <div id={`analytics-panel-${sectionNames[section.title].split(' ')[0]}`}
              className={`analytics-section-body ${isVisible && sectionCollapsed ? 'is-collapsed' : ''}`}>
            <div className={`report-question-grid analytics-question-grid ${section.title === 'Educational status' ? 'education-reference-grid' : section.title === 'LCSOL progress' ? 'lcsol-reference-grid' : ''}`}>
              {fields.map((field) => {
                const { answered, options, skipped, notApplicable, conflicts } = questionCounts(summary, field.name, field.options);
                const overlaps = ['lcsolEnrolled', 'lcsolStatus'].includes(field.name)
                  && options.reduce((sum, option) => sum + option.count, 0) > answered;

                return (
                  <article key={field.name} className={`analytics-question analytics-question--${field.name}`}>
                    <div className={field.name === 'consent' || field.name === 'sex' ? 'analytics-panel-heading' : 'analytics-question-heading'}>
                      {field.name === 'consent' && <ShieldCheck size={22} aria-hidden="true" />}
                      {field.name === 'sex' && <UsersRound size={22} aria-hidden="true" />}
                      <div><h4 className="font-bold leading-snug">{field.name === 'lcsolStatus' ? 'Current LCSOL stage' : field.label}</h4>
                      {field.type === 'checks' && field.options.length > 1 && <p className="text-xs text-slate-600">Multiple answers allowed</p>}
                    </div></div>
                    {isVisible && !sectionCollapsed && <div className="analytics-card-actions print:hidden">
                      {(conflicts > 0 || overlaps) && <details className="education-warning"><summary aria-label="Data inconsistency"><TriangleAlert size={15} /></summary>
                        <p>{overlaps ? 'Some submissions reported more than one option. Counts include each reported option.' : `${conflicts} ${conflicts === 1 ? 'response' : 'responses'} outside the expected school-status group.`}</p></details>}
                      <button type="button" aria-label={`Inspect chart: ${field.label}`} title="Inspect chart"
                        onClick={event => { inspectionTrigger.current = event.currentTarget; setInspectionField(field.name); }}><Maximize2 size={15} aria-hidden="true" /></button>
                    </div>}
                    <p className="education-coverage-meta">
                      Answered {answered} ({formatPercent.format(answered / summary.total)}) · Skipped {skipped} ({formatPercent.format(skipped / summary.total)}) · N/A {notApplicable} ({formatPercent.format(notApplicable / summary.total)})
                    </p>
                    {isVisible && !sectionCollapsed && <div className="analytics-plot print:hidden">
                      <ResponseChart field={field.name} options={options} answered={answered} total={summary.total} onSelect={chooseCategory(field.name)} />
                    </div>}
                    {options.length > 0 && (
                      <table aria-label={field.label} className="hidden w-full border-collapse text-xs print:table">
                        <thead className="border-b border-slate-300 text-slate-700">
                          <tr><th scope="col" className="text-left">Answer choice</th><th scope="col" className="text-right">Count</th><th scope="col" className="pl-2 text-right">Share</th></tr>
                        </thead>
                        <tbody>
                          {options.map(({ label, count }) => (
                            <tr key={label} className="border-b border-slate-100">
                              <td className="py-0.5 pr-2">{label}</td>
                              <td className="text-right tabular-nums">{count}</td>
                              <td className="whitespace-nowrap pl-2 text-right tabular-nums">{formatPercent.format(answered ? count / answered : 0)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </article>
                );
              })}
              {isVisible && !sectionCollapsed && section.title === 'LCSOL progress' && stageCounts && lcsolCoverage && <>
                <article className="analytics-question lcsol-journey-card print:hidden">
                  <h4 className="analytics-question-heading flex items-center gap-2 font-bold"><MapIcon size={22} className="text-violet-700" /> LCSOL Journey Map</h4>
                  <div className="analytics-card-actions"><button type="button" aria-label="Inspect journey map" onClick={event => openInspection(event, 'lcsolJourney')}><Maximize2 size={15} /></button></div>
                  <JourneyMap stages={orderedStages} answered={stageCounts.answered} onStage={label => {
                    inspectionTrigger.current = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
                    setSelectedStage(orderedStages.find(stage => stage.label === label) ?? null);
                  }} />
                </article>
                <article className="analytics-question lcsol-coverage-card print:hidden">
                  <h4 className="analytics-question-heading flex items-center gap-2 font-bold"><Target size={20} className="text-violet-700" /> Response Coverage</h4>
                  <div className="analytics-card-actions"><button type="button" aria-label="Inspect LCSOL response coverage" onClick={event => openInspection(event, 'lcsolCoverage')}><Maximize2 size={15} /></button></div>
                  <EducationCoverage {...lcsolCoverage} onSelect={chooseCategory('lcsolCoverage')} />
                </article>
              </>}
              {isVisible && !sectionCollapsed && section.title === 'Educational status' && schoolCoverage && (
                <article className="analytics-question education-coverage-card print:hidden">
                  <h4 className="analytics-question-heading flex items-center gap-2 font-bold"><Target size={20} className="text-violet-700" /> Response Coverage</h4>
                  <div className="analytics-card-actions"><button type="button" aria-label="Inspect response coverage"
                    onClick={event => { inspectionTrigger.current = event.currentTarget; setInspectionField('educationCoverage'); }}>
                    <Maximize2 size={15} aria-hidden="true" />
                  </button></div>
                  <EducationCoverage answered={schoolCoverage.answered} skipped={schoolCoverage.skipped}
                    notApplicable={schoolCoverage.notApplicable} total={summary.total} onSelect={chooseCategory('schoolStatus')} />
                </article>
              )}
            </div>
            </div>
          </div>
        );
      })}
          {months.length > 0 ? (
            <figure className={`min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 ${activeSection === 'Overview' ? '' : 'hidden'}`}>
              <figcaption className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-semibold">
                Monthly check-ins <span className="text-xs font-normal text-slate-600">{months.length === 1 ? 'Selected month' : months.length === 12 ? 'Up to 12 months ending in the selected period' : 'Selected period'}</span>
              </figcaption>
              {/* Adapted from BoardUI's Revenue Chart Card pattern.
                  https://www.boardui.com/components/revenue-chart-card */}
              {activeSection === 'Overview' && <div className="h-64 w-full print:hidden" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={months} className="cursor-pointer" margin={{ top: 20, right: 12, bottom: 0, left: 0 }} onClick={event => {
                    const point = months[event?.activeTooltipIndex ?? -1];
                    if (point?.count) openDrilldown({ title: point.fullLabel, ...selectDate(point.month + '-01', true) });
                  }}>
                    <YAxis width={32} allowDecimals={false} tickCount={4} tickLine={false} axisLine={false}
                      tick={{ fontSize: 11, fill: '#475569' }} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8}
                      interval="preserveStartEnd" tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel ?? ''}
                      formatter={value => [value, 'Check-ins']}
                      cursor={{ fill: '#e4efe4', opacity: 0.65 }}
                      contentStyle={{ borderRadius: 8, borderColor: '#d9e4da', fontSize: 12 }}
                    />
                    <Area type="linear" dataKey="count" stroke="#7c3aed" strokeWidth={2.5} fill="#ede9fe" dot={{ r: 3, fill: '#7c3aed' }} isAnimationActive={false}>
                      <LabelList dataKey="count" position="top" offset={9} formatter={value => Number(value) > 0 ? String(value) : ''}
                        fill="#5b21b6" fontSize={12} fontWeight={700} />
                    </Area>
                  </AreaChart>
                </ResponsiveContainer>
              </div>}
              {activeSection === 'Overview' && <details className="text-xs text-slate-600 print:hidden"><summary className="cursor-pointer">Monthly data</summary>
                <ul className="mt-1 grid max-h-40 grid-cols-2 gap-1 overflow-auto">{months.map(({ month, fullLabel, count }) => <li key={month}>
                  <button type="button" disabled={!count} className="hover:underline" onClick={() =>
                    openDrilldown({ title: fullLabel, ...selectDate(month + '-01', true) })}>{fullLabel}: {count}</button>
                </li>)}</ul>
              </details>}
              <table className="sr-only print:not-sr-only print:w-full print:text-xs">
                <thead><tr><th scope="col" className="text-left">Month</th><th scope="col" className="text-right">Check-ins</th></tr></thead>
                <tbody>
                  {months.map(({ month, fullLabel, count }) => <tr key={month}>
                    <th scope="row" className="text-left font-normal">{fullLabel}</th>
                    <td className="text-right tabular-nums">{count}</td>
                  </tr>)}
                </tbody>
              </table>
            </figure>
          ) : null}
      <Dialog open={Boolean(drilldown) || Boolean(inspection) || coverageOpen || journeyOpen || lcsolCoverageOpen || Boolean(selectedStage)} onOpenChange={open => { if (!open) { setInspectionField(null); setSelectedStage(null); setDrilldown(null); } }}>
        {drilldown && <DialogContent className="max-h-[90dvh] overflow-y-auto" onCloseAutoFocus={event => {
          if (inspectionTrigger.current?.isConnected) { event.preventDefault(); inspectionTrigger.current.focus(); }
        }}>
          <DialogHeader><DialogTitle>{drilldown.title}</DialogTitle><DialogDescription>Respondents in the selected chart group · {appliedLabel}</DialogDescription></DialogHeader>
          {drilldown.field === 'lcsolCoverage' ? (
            <CoverageRespondents api={api} query={query} option={drilldown.option} />
          ) : <ChartRespondents key={JSON.stringify(drilldown) + query} api={api} query={query} target={drilldown} />}
        </DialogContent>}
        {summary && inspected && inspection && <DialogContent className="analytics-inspection h-[94dvh] w-[96vw] max-w-[96vw] content-start overflow-y-auto"
          onCloseAutoFocus={event => {
            if (inspectionTrigger.current?.isConnected) {
              event.preventDefault();
              inspectionTrigger.current.focus();
            }
          }}>
          <DialogHeader><DialogTitle>{inspected.label}</DialogTitle>
            <DialogDescription>{inspection.answered} of {summary.total} submissions answered. Percentages use {['lcsolEnrolled', 'consent', 'sex'].includes(inspected.name) ? 'all submissions' : 'answered submissions'}.</DialogDescription>
          </DialogHeader>
          <Coverage answered={inspection.answered} skipped={inspection.skipped} notApplicable={inspection.notApplicable} total={summary.total} />
          {inspected.name === 'consent' || inspected.name === 'sex' ? <PrivacyDonut summary={summary} field={inspected.name} onSelect={chooseCategory(inspected.name)} /> :
          <ResponseChart field={inspected.name} options={inspection.options} answered={inspection.answered} total={summary.total} inspect onSelect={chooseCategory(inspected.name)} />}
        </DialogContent>}
        {coverageOpen && summary && schoolCoverage && <DialogContent className="analytics-inspection">
          <DialogHeader><DialogTitle>Response Coverage</DialogTitle><DialogDescription>Current educational status question.</DialogDescription></DialogHeader>
          <EducationCoverage answered={schoolCoverage.answered} skipped={schoolCoverage.skipped}
            notApplicable={schoolCoverage.notApplicable} total={summary.total} onSelect={chooseCategory('schoolStatus')} />
        </DialogContent>}
        {(selectedStage || journeyOpen || lcsolCoverageOpen) && <DialogContent className="max-h-[90dvh] w-[96vw] max-w-5xl overflow-y-auto"
          onCloseAutoFocus={event => {
            if (inspectionTrigger.current?.isConnected) { event.preventDefault(); inspectionTrigger.current.focus(); }
          }}>
          {selectedStage && stageCounts ? <>
            <DialogHeader><DialogTitle>{selectedStage.label}</DialogTitle><DialogDescription>
              {selectedStage.count} responses ({formatPercent.format(stageCounts.answered ? selectedStage.count / stageCounts.answered : 0)}) · {appliedLabel}
            </DialogDescription></DialogHeader>
            <ChartRespondents key={selectedStage.label + query} api={api} query={query} target={stageDrilldown!} />
          </> : journeyOpen && stageCounts ? <>
            <DialogHeader><DialogTitle>LCSOL Journey Map</DialogTitle><DialogDescription>Current stage distribution in configured order.</DialogDescription></DialogHeader>
            <JourneyMap stages={orderedStages} answered={stageCounts.answered} onStage={label => setSelectedStage(orderedStages.find(stage => stage.label === label) ?? null)} />
          </> : lcsolCoverage && <>
            <DialogHeader><DialogTitle>Response Coverage</DialogTitle><DialogDescription>Share of answered enrollment and stage questions.</DialogDescription></DialogHeader>
            <EducationCoverage {...lcsolCoverage} onSelect={chooseCategory('lcsolCoverage')} />
          </>}
        </DialogContent>}
      </Dialog>
      </>}
    </section>
  );
}
