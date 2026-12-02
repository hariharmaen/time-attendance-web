import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { reportingApi, type AttendanceStatus, type DailyAttendanceReport } from '../reporting/reporting';

const LIMIT = 20;
const statuses: AttendanceStatus[] = ['present', 'absent', 'leave', 'holiday', 'incomplete', 'invalid'];
const iso = /^\d{4}-\d{2}-\d{2}$/;
// Prefer the configured attendance calendar; fall back to Jakarta for this deployment.
const APP_TIMEZONE = import.meta.env.VITE_APP_TIMEZONE || 'Asia/Jakarta';
const MAX_RANGE_DAYS = 31;
function appToday(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find(part => part.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
function utcCalendarDay(value: string): number | null {
  if (!iso.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const day = Date.UTC(y, m - 1, d);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== value) return null;
  return day;
}
function daysInclusive(from: string, to: string): number | null {
  const start = utcCalendarDay(from);
  const end = utcCalendarDay(to);
  return start === null || end === null ? null : Math.round((end - start) / 86400000) + 1;
}
function showTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
function showStatus(status: AttendanceStatus) { return status[0].toUpperCase() + status.slice(1); }
function failureMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 403) return 'Access denied. Your account does not have attendance report permission or location access.';
    if (e.status === 400) return 'Invalid filters. Check the date range and status.';
    return e.message;
  }
  return 'Unable to load attendance records.';
}
export function AttendancePage({ session, onUnauthorized }: {session: AuthSession; onUnauthorized: () => void}) {
  const [initialDates] = useState(() => {
    const today = appToday();
    return {from: `${today.slice(0, 7)}-01`, to: today};
  });
  const [from, setFrom] = useState(initialDates.from);
  const [to, setTo] = useState(initialDates.to);
  const [status, setStatus] = useState<AttendanceStatus | ''>('');
  const [applied, setApplied] = useState({...initialDates, status: '' as AttendanceStatus | ''});
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<DailyAttendanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [validation, setValidation] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    reportingApi.dailyAttendance(session, {
      date_from: applied.from, date_to: applied.to,
      status: applied.status || undefined, page, limit: LIMIT,
      sort: 'work_date_desc',
    }, controller.signal).then(response => {
      if (controller.signal.aborted) return;
      setResult(response);
      if (page > 1 && (page - 1) * LIMIT >= response.meta.total) setPage(1);
    }).catch(reason => {
      if (controller.signal.aborted) return;
      setResult(null);
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(failureMessage(reason));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, onUnauthorized, applied, page, reload]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const range = daysInclusive(from, to);
    if (range === null || range <= 0) {
      setValidation('Enter valid dates. From must not be after To.');
      return;
    }
    if (range > MAX_RANGE_DAYS) {
      setValidation('Select a date range of 31 days or less. Use another period for historical records.');
      return;
    }
    setValidation(''); setPage(1);
    setApplied({from, to, status});
  }
  const records = result?.data ?? [];
  const total = result?.meta.total ?? 0;
  const maxPage = Math.max(1, Math.ceil(total / LIMIT));
  return <div className="locations-management attendance-management">
    <div className="title-row"><div><div className="page-kicker">ATTENDANCE / RECORDS</div><h1>Attendance</h1><p>Attendance records from the reporting API. Read-only view.</p></div>
      <div className="title-actions"><Button variant="filter" disabled={loading} onClick={() => setReload(n => n + 1)}><RefreshCw size={16}/> Refresh</Button></div></div>
    <section className="surface-card table-card">
      <div className="card-header table-head"><div><h3>Attendance records</h3><p>Server-side pagination · {total} records</p></div></div>
      <form className="ta-attendance-filters" onSubmit={applyFilters}>
        <label>From<input type="date" required value={from} onChange={e => setFrom(e.target.value)}/></label>
        <label>To<input type="date" required min={from || undefined} value={to} onChange={e => setTo(e.target.value)}/></label>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value as AttendanceStatus | '')}><option value="">All statuses</option>{statuses.map(s => <option key={s} value={s}>{showStatus(s)}</option>)}</select></label>
        <Button variant="primary" type="submit" disabled={loading}>Apply filters</Button>
      </form>
      {validation && <div className="locations-error" role="alert">{validation}</div>}
      {error && <div className="locations-error" role="alert">{error}</div>}
      {loading ? <p className="locations-loading">Loading attendance…</p> : !error && records.length === 0 ? <EmptyState title="No attendance records" description="No records match the selected dates and status."/> : records.length > 0 ? <div className="table-scroll"><table><thead><tr><th>WORK DATE</th><th>EMPLOYEE</th><th>STATUS</th><th>CLOCK IN</th><th>CLOCK OUT</th><th>LATE</th><th>EARLY</th><th>WORKED</th><th>SHIFT</th></tr></thead><tbody>{records.map(row => <tr key={row.attendance_id}>
        <td>{row.work_date}</td><td><b>{row.employee_name}</b><div className="ta-attendance-muted">{row.emp_code}</div></td>
        <td>{showStatus(row.status)}</td><td>{showTime(row.clock_in)}</td><td>{showTime(row.clock_out)}</td>
        <td>{row.late_minutes} min</td><td>{row.early_minutes} min</td><td>{row.work_minutes} min</td>
        <td>{row.shift_match_status === 'unknown' ? '—' : row.shift_match_status.replace(/_/g, ' ')}</td>
      </tr>)}</tbody></table></div> : null}
      <div className="table-foot"><span>Page {page} of {maxPage} · {total} total</span><div className="locations-pagination"><button type="button" aria-label="Previous page" disabled={loading || page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}><ChevronLeft size={17}/></button><button type="button" aria-label="Next page" disabled={loading || page >= maxPage} onClick={() => setPage(p => p + 1)}><ChevronRight size={17}/></button></div></div>
    </section>
  </div>;
}
