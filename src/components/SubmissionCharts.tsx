import { CalendarDays } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export type SubmissionMetrics = { total: number; new: number; followUp: number; completed: number; overdue: number; unassigned: number; dueToday: number; recent: number; previous: number };
export type SubmissionPoint = { date: string; count: number };

const percent = new Intl.NumberFormat('en-PH', { style: 'percent', maximumFractionDigits: 1 });
const day = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const month = new Intl.DateTimeFormat('en-PH', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function SubmissionCharts({ metrics, points, trend, onTrend, onStatus, onDate }: {
  metrics: SubmissionMetrics; points: SubmissionPoint[]; trend: string;
  onTrend: (value: string) => void; onStatus: (value: string) => void; onDate: (start: string, end: string) => void;
}) {
  const data = [
    { name: 'New', value: metrics.new, color: '#7c3aed' },
    { name: 'In Follow-up', value: metrics.followUp, color: '#2563eb' },
    { name: 'Completed', value: metrics.completed, color: '#16a34a' },
  ];
  const dateLabel = (value: string) => (trend === 'year' || trend === 'all' ? month : day).format(new Date(value + 'T00:00:00Z'));
  function selectPoint(point: SubmissionPoint | undefined) {
    if (!point?.count) return;
    const end = new Date(point.date + 'T00:00:00Z');
    if (trend === 'year' || trend === 'all') end.setUTCMonth(end.getUTCMonth() + 1, 0);
    onDate(point.date, end.toISOString().slice(0, 10));
  }
  return <div className="submission-chart-grid">
    <section className="submission-card">
      <h2>Submission Status</h2>
      <div className="submission-donut">
        <div className="submission-plot" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={metrics.total ? data : [{ name: 'No submissions', value: 1, color: '#e5e7eb' }]} dataKey="value" innerRadius="59%" outerRadius="96%" isAnimationActive={false}
                onClick={(_, index) => { if (metrics.total && data[index]) onStatus(data[index].name); }}>
                {(metrics.total ? data : [{ color: '#e5e7eb' }]).map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              {metrics.total > 0 && <Tooltip formatter={value => [Number(value) + ' (' + percent.format(Number(value) / metrics.total) + ')', 'Submissions']} />}
            </PieChart>
          </ResponsiveContainer>
          <div className="submission-donut-total"><strong>{metrics.total}</strong><small>Submissions</small></div>
        </div>
        <ul className="submission-status-legend">
          {data.map(({ name, value, color }) => <li key={name}><button type="button" onClick={() => onStatus(name)}>
            <span style={{ background: color }} aria-hidden="true" />{name}<strong>{value} ({percent.format(metrics.total ? value / metrics.total : 0)})</strong>
          </button></li>)}
        </ul>
      </div>
    </section>
    <section className="submission-card">
      <div className="submission-panel-heading"><h2>Submissions Over Time</h2>
        <label className="submission-field"><CalendarDays size={16} aria-hidden="true" /><span className="sr-only">Chart date range</span>
          <select value={trend} onChange={event => onTrend(event.target.value)}>
            {[7, 10, 30, 90].map(days => <option key={days} value={days}>Last {days} days</option>)}
            <option value="year">This year</option><option value="all">All time</option>
          </select>
        </label>
      </div>
      {points.length > 0 && <div className="submission-plot" aria-hidden="true"><ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} className="cursor-pointer" onClick={event => selectPoint(points[event?.activeTooltipIndex ?? -1])} margin={{ top: 12, right: 20, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#ebe8f4" />
          <XAxis dataKey="date" tickFormatter={dateLabel} minTickGap={15} tick={{ fontSize: 11 }} />
          <YAxis width={32} allowDecimals={false} domain={[0, 'auto']} tick={{ fontSize: 11 }} />
          <Tooltip labelFormatter={dateLabel} formatter={value => [value, 'Submissions']} />
          <Area type="linear" dataKey="count" name="Submissions" stroke="#7c3aed" fill="#ede5fc" strokeWidth={2}
            dot={points.length <= 30 ? { r: 3, fill: '#fff', strokeWidth: 2 } : false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer></div>}
      <details className="text-xs text-slate-600"><summary className="cursor-pointer">Trend data</summary>
        <ul className="mt-1 grid max-h-40 grid-cols-2 gap-1 overflow-auto">{points.map(point => <li key={point.date}><button type="button" disabled={!point.count} className="hover:underline" onClick={() => selectPoint(point)}>{dateLabel(point.date)}: {point.count}</button></li>)}</ul>
      </details>
    </section>
  </div>;
}
