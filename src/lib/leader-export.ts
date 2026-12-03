type Cell = string | number;
export type ReportTable = { title: string; columns: string[]; rows: Cell[][]; note?: string; group?: string };

export function downloadLeaderCsv(filename: string, columns: string[], rows: Cell[][]) {
  const escape = (value: Cell) => {
    const text = String(value);
    const prefix = typeof value === 'string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(text) ? "'" : '';
    return '"' + prefix + text.replace(/"/g, '""') + '"';
  };
  const csv = [columns, ...rows].map(row => row.map(escape).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename + '.csv' });
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printLeaderReport(title: string, subtitle: string, tables: ReportTable[], landscape = false) {
  const frame = document.createElement('iframe');
  frame.title = 'Printable leader report';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.append(frame);
  const doc = frame.contentDocument;
  const target = frame.contentWindow;
  if (!doc || !target) { frame.remove(); throw new Error('Could not open the print report.'); }
  doc.title = title;
  const add = (parent: HTMLElement, tag: string, value?: Cell) => {
    const element = doc.createElement(tag);
    if (value !== undefined) element.textContent = String(value);
    parent.append(element);
    return element;
  };
  add(doc.head, 'style', `
    @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 14mm; }
    * { box-sizing: border-box; print-color-adjust: exact; }
    body { margin: 0; font: 11pt/1.4 system-ui, sans-serif; color: #171431; }
    header { border-bottom: 2px solid #7c3aed; padding-bottom: 12px; margin-bottom: 18px; }
    header p:first-child { color: #6435bd; font-weight: 700; }
    h1, p { margin: 0; } h1 { font-size: 23pt; }
    h2:not(.report-group) { font-size: 13pt; margin: 16px 0 5px; break-after: avoid; }
    .report-group { font-size: 15pt; color: #6435bd; margin: 22px 0 6px; break-after: avoid; }
    section > p { font-size: 9pt; margin-bottom: 6px; break-after: avoid; }
    table { border-collapse: collapse; width: 100%; font-size: 9pt; }
    thead { display: table-header-group; } tr { break-inside: avoid; }
    th, td { text-align: left; vertical-align: top; padding: 5px 7px; border-bottom: 1px solid #ded9eb; overflow-wrap: anywhere; }
    th { background: #eee8fc; } td { font-variant-numeric: tabular-nums; }
    tbody tr:nth-child(even) { background: #f8f6fc; }
    footer { margin-top: 16px; color: #51466b; font-size: 9pt; }
  `);
  const header = add(doc.body, 'header');
  add(header, 'p', 'LifeGen Youth Welfare');
  add(header, 'h1', title);
  add(header, 'p', subtitle);
  let group: string | undefined;
  for (const report of tables) {
    if (report.group && report.group !== group && report.group !== title) {
      add(doc.body, 'h2', report.group).className = 'report-group';
    }
    group = report.group;
    const section = add(doc.body, 'section');
    add(section, 'h2', report.title);
    if (report.note) add(section, 'p', report.note);
    if (!report.rows.length) {
      add(section, 'p', 'No records in this reporting period.');
      continue;
    }
    const table = add(section, 'table');
    const headings = add(add(table, 'thead'), 'tr');
    for (const label of report.columns) add(headings, 'th', label).setAttribute('scope', 'col');
    const body = add(table, 'tbody');
    for (const row of report.rows) {
      const tr = add(body, 'tr');
      for (const cell of row) add(tr, 'td', cell);
    }
  }
  add(doc.body, 'footer', 'LifeGen Youth Welfare · Powered by LCF Dev Team');
  target.addEventListener('afterprint', () => frame.remove(), { once: true });
  target.focus();
  target.print();
}

export function recordLeaderActivity(api: string, activity: 'review' | 'analyticsExport' | 'submissionExport', reference?: string) {
  void fetch(api + '?action=auditActivity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ activity, reference }),
    keepalive: true,
  }).catch(() => {});
}
