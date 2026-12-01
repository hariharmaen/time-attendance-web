import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AlertCircle, CalendarDays, Clock3, RefreshCcw, Users, CheckCircle2, Building2 } from 'lucide-react';
import { EmptyState, SearchField } from '../../components/ui';
import type { AuthSession } from '../auth/auth';
import { ApiError } from '../../lib/api/client';
import { levelsApi, type OrganizationLevel } from '../levels/levels';
import {
  reportingApi,
  type DailyAttendanceReport,
  type DateRangeSummaryReport,
  type ExceptionSummaryReport,
  type OvertimeRecapReport,
} from './reporting';

type Reports = {
  daily: DailyAttendanceReport;
  range: DateRangeSummaryReport;
  exceptions: ExceptionSummaryReport;
  overtime: OvertimeRecapReport;
};

function jakartaDate(): string {
  // Report work_date is in the API APP_TIMEZONE (configured as Asia/Jakarta).
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (key: string) => parts.find(item => item.type === key)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function priorDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - days);
  return value.toISOString().slice(0, 10);
}
function number(value: number | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('en-US') : '—';
}
function timestamp(value: string | null): string {
  if (!value) return '—';
  // Report values are backend timestamp strings; do not alter timezone assumptions.
  return value.replace('T', ' ').slice(0, 16);
}
function failureMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'You do not have permission to view these reports.';
    if (error.status === 401) return 'Your session has expired. Please sign in again.';
    return error.message;
  }
  return 'Unable to load reporting data.';
}

export function LiveDashboard({ session, onUnauthorized }: {
  session: AuthSession;
  onUnauthorized: () => void;
}) {
  const [day, setDay] = useState(jakartaDate);
  const [levelInput, setLevelInput] = useState('');
  const [levels, setLevels] = useState<OrganizationLevel[]>([]);
  const [levelsLoading, setLevelsLoading] = useState(true);
  const [levelsError, setLevelsError] = useState('');
  const [levelsReload, setLevelsReload] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [reload, setReload] = useState(0);
  const [reports, setReports] = useState<Reports | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const levelId = levelInput === '' ? undefined : Number(levelInput);
  const badDay = !/^\d{4}-\d{2}-\d{2}$/.test(day);

  useEffect(() => {
    const controller = new AbortController();
    setLevelsLoading(true);
    setLevelsError('');
    levelsApi.listAll(session, controller.signal).then(result => {
      if (!controller.signal.aborted) {
        setLevels(result);
        setLevelInput(current => current && !result.some(level => String(level.id) === current) ? '' : current);
      }
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setLevels([]);
      setLevelInput('');
      setPage(1);
      setLevelsError(reason instanceof ApiError && reason.status === 403
        ? 'Organization level selection requires levels.read permission.'
        : 'Unable to load organization levels.');
    }).finally(() => {
      if (!controller.signal.aborted) setLevelsLoading(false);
    });
    return () => controller.abort();
  }, [session, onUnauthorized, levelsReload]);

  useEffect(() => {
    if (badDay) { setLoading(false); setReports(null); setError('Enter a valid date.'); return; }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setReports(null); // Do not display previous filter data during loading/error.
    const dailyFilter = { date_from: day, date_to: day, level_id: levelId, page, limit: 20, sort: 'employee_asc' as const };
    const sevenDayFilter = { date_from: priorDays(day, 6), date_to: day, level_id: levelId, page: 1, limit: 20 };
    Promise.all([
      reportingApi.dailyAttendance(session, dailyFilter, controller.signal),
      reportingApi.dateRangeSummary(session, sevenDayFilter, controller.signal),
      reportingApi.exceptionSummary(session, { date_from: day, date_to: day, level_id: levelId, page: 1, limit: 20 }, controller.signal),
      reportingApi.overtimeRecap(session, { ...dailyFilter, page: 1, limit: 20 }, controller.signal),
    ]).then(([daily, range, exceptions, overtime]) => {
      if (controller.signal.aborted) return;
      setReports({ daily, range, exceptions, overtime });
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(failureMessage(reason));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, onUnauthorized, day, levelId, badDay, page, reload]);

  const rows = useMemo(() => {
    const keyword = query.toLowerCase().trim();
    const data = reports?.daily.data ?? [];
    if (!keyword) return data;
    return data.filter(row => [row.emp_code, row.employee_name, row.status, row.level_name ?? '']
      .some(value => value.toLowerCase().includes(keyword)));
  }, [query, reports]);
  const totals = reports?.daily.summary;
  const daily = reports?.daily;

  return <div className="live-dashboard">
    <div className="title-row">
      <div><div className="page-kicker">LIVE REPORTING</div><h1>Attendance overview</h1>
        <p>Persisted attendance and operational reports from the Time Attendance API.</p></div>
      <div className="title-actions"><button type="button" className="filter-button" onClick={() => setReload(v => v + 1)} disabled={loading}>
        <RefreshCcw size={16}/> Refresh reports</button></div>
    </div>
    <div className="dash-filters">
      <label className="date-chip"><CalendarDays size={17}/><span>Work date</span>
        <input aria-label="Work date" type="date" value={day} onChange={e => { setDay(e.target.value); setPage(1); }}/></label>
      <label className="date-chip live-level-filter"><Building2 size={17}/><span>Organization level</span>
        <select aria-label="Organization level" value={levelInput} disabled={levelsLoading || !!levelsError}
          onChange={e => { setLevelInput(e.target.value); setPage(1); setQuery(''); }}>
          <option value="">{levelsLoading ? 'Loading levels…' : 'All permitted levels'}</option>
          {levels.map(level => <option key={level.id} value={String(level.id)}>
            {level.name} ({level.code})
          </option>)}
        </select></label>
    </div>
    {levelsError && <div className="live-message live-error" role="alert"><AlertCircle size={18}/>
      <span>{levelsError} Reports remain available without a level filter.</span>
      <button className="filter-button" type="button" onClick={() => setLevelsReload(v => v + 1)}>Retry levels</button>
    </div>}
    {loading && <div className="live-message" role="status">Loading live reporting data…</div>}
    {error && <div className="live-message live-error" role="alert"><AlertCircle size={18}/>{error}</div>}
    {!loading && !error && reports && <>
      <div className="stats-grid" aria-label="Live reporting indicators">
        <LiveStat label="Attendance records" value={number(totals?.record_count)} description="Persisted records · selected day" icon={<Users size={19}/>}/>
        <LiveStat label="Present records" value={number(totals?.present_count)} description="Selected day" icon={<CheckCircle2 size={19}/>}/>
        <LiveStat label="Late minutes" value={number(totals?.total_late_minutes)} description="Total minutes, not employee count" icon={<Clock3 size={19}/>}/>
        <LiveStat label="Open exceptions" value={number(reports.exceptions.summary.open_count)} description="Selected day" icon={<AlertCircle size={19}/>}/>
      </div>
      <div className="live-summary-grid">
        <section className="surface-card live-summary-card"><div className="card-header"><div><h3>Seven-day attendance summary</h3>
          <p>{priorDays(day, 6)} to {day} · all matching persisted records</p></div></div>
          <div className="live-mini-metrics">
            <div><span>Employees with records</span><strong>{number(reports.range.summary.employee_count)}</strong></div>
            <div><span>Present</span><strong>{number(reports.range.summary.present_count)}</strong></div>
            <div><span>Absent</span><strong>{number(reports.range.summary.absent_count)}</strong></div>
            <div><span>Incomplete</span><strong>{number(reports.range.summary.incomplete_count)}</strong></div>
          </div>
          <p className="live-fineprint">No automatic absence or scheduled headcount is inferred from missing records.</p>
        </section>
        <section className="surface-card live-summary-card"><div className="card-header"><div><h3>Operational recap</h3>
          <p>{day} · recorded exceptions and overtime</p></div></div>
          <div className="live-mini-metrics">
            <div><span>All exceptions</span><strong>{number(reports.exceptions.summary.exception_count)}</strong></div>
            <div><span>Acknowledged</span><strong>{number(reports.exceptions.summary.acknowledged_count)}</strong></div>
            <div><span>Overtime records</span><strong>{number(reports.overtime.summary.record_count)}</strong></div>
            <div><span>Overtime minutes</span><strong>{number(reports.overtime.summary.total_actual_minutes)}</strong></div>
          </div>
          <p className="live-fineprint">Overtime minutes come from the administrative overtime recap, not payroll calculations.</p>
        </section>
      </div>
      <section className="surface-card table-card">
        <div className="card-header table-head"><div><h3>Attendance records</h3>
          <p>Live daily report · selected work date</p></div>
          <SearchField label="Search current page" placeholder="Search current page…" value={query} onChange={e => setQuery(e.target.value)}/>
        </div>
        <div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>ORGANIZATION LEVEL</th><th>WORK DATE</th>
          <th>CLOCK IN</th><th>CLOCK OUT</th><th>LATE (MIN)</th><th>STATUS</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.attendance_id}>
            <td><div className="employee-cell"><span className="employee-avatar">{row.employee_name.slice(0, 1).toUpperCase()}</span>
              <span><b>{row.employee_name}</b><small>{row.emp_code}</small></span></div></td>
            <td>{row.level_name ?? 'Unassigned'}</td><td>{row.work_date}</td>
            <td>{timestamp(row.clock_in)}</td><td>{timestamp(row.clock_out)}</td>
            <td>{number(row.late_minutes)}</td><td><span className={`live-status status-${row.status}`}>{row.status}</span></td>
          </tr>)}</tbody></table>
          {rows.length === 0 && <EmptyState title="No attendance records" description={query ? 'No matches on this page. Clear the search or change page.' : 'No persisted attendance records for this organization/date filter.'}/>}
        </div>
        <div className="table-foot"><span>Page {daily?.meta.page} · {number(daily?.meta.total)} matching records · search applies to current page</span>
          <div className="live-pagination"><button type="button" disabled={page <= 1} onClick={() => { setPage(v => v - 1); setQuery(''); }}>Previous</button>
            <button type="button" disabled={!daily || page * daily.meta.limit >= daily.meta.total}
              onClick={() => { setPage(v => v + 1); setQuery(''); }}>Next</button></div>
        </div>
      </section>
    </>}
  </div>;
}

function LiveStat({label, value, description, icon}: {label:string; value:string; description:string; icon:ReactNode}) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon blue">{icon}</span></div>
    <strong>{value}</strong><small>{description}</small></div>;
}
