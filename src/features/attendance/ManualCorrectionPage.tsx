import { useState, type FormEvent } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { Button } from '../../components/ui';
import { confirmDialog } from '../../components/confirmDialog';
import { employeesApi, type Employee } from '../employees/employees';
import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';
import { reportingApi, type AttendanceStatus, type DailyAttendanceRow } from '../reporting/reporting';

const statuses: AttendanceStatus[] = ['present', 'absent', 'leave', 'holiday', 'incomplete', 'invalid'];
const dateRE = /^\d{4}-\d{2}-\d{2}$/;
const appZone = import.meta.env.VITE_APP_TIMEZONE || 'Asia/Jakarta';
const pad = (n: number) => String(n).padStart(2, '0');
function appDate(): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: appZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const p = (name: string) => parts.find(part => part.type === name)?.value || '';
  return `${p('year')}-${p('month')}-${p('day')}`;
}
function localInput(value: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function toInstant(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Enter a valid date and time.');
  return date.toISOString();
}
function message(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 401) return 'Session expired. Please sign in again.';
    if (e.status === 403) return 'You do not have permission to view or correct this attendance.';
    if (e.status === 404) return 'Attendance record was not found.';
    if (e.status === 409) return 'Correction conflict (409). The record revision may have changed, or imported attendance may be protected. No changes were saved. Check the record source and reload before retrying.';
    if (e.status === 400) return 'Correction rejected. Check the timestamps, status, and reason.';
    return e.message;
  }
  return e instanceof Error ? e.message : 'Unable to complete this operation.';
}

export function ManualCorrectionPage({ session, onUnauthorized }: {session: AuthSession; onUnauthorized: () => void}) {
  const [employeeCode, setEmployeeCode] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [workDate, setWorkDate] = useState(appDate);
  const [record, setRecord] = useState<DailyAttendanceRow | null>(null);
  const [clockIn, setClockIn] = useState('');
  const [clockOut, setClockOut] = useState('');
  const [status, setStatus] = useState<AttendanceStatus>('incomplete');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState<number | null>(null);

  // The current backend employee list API has pagination but no emp_code lookup.
  // Resolve a typed employee code through scoped, paginated reads without
  // exposing internal DB IDs in the form. Never fetch employees on page load.
  async function resolveEmployeeByCode(code: string): Promise<Employee | null> {
    const normalized = code.trim().toUpperCase();
    const first = await employeesApi.list(session, 1, {});
    const firstMatch = first.data.find(e => e.emp_code.toUpperCase() === normalized);
    if (firstMatch) return firstMatch;
    const totalPages = Math.ceil(first.meta.total / first.meta.limit);
    // Bound the fallback scan to protect API and browser until a dedicated
    // server-side employee-code lookup is introduced.
    if (totalPages > 50) {
      throw new Error('Employee directory is too large for code lookup in this version. Ask an administrator to enable server-side employee code search.');
    }
    for (let start = 2; start <= totalPages; start += 4) {
      const pages = await Promise.all(
        Array.from({ length: Math.min(4, totalPages - start + 1) }, (_, i) =>
          employeesApi.list(session, start + i, {})
        )
      );
      for (const page of pages) {
        const found = page.data.find(e => e.emp_code.toUpperCase() === normalized);
        if (found) return found;
      }
    }
    return null;
  }
  function clearSelection() { setRecord(null); setRevision(null); setNotice(''); }
  async function search(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault(); setError(''); setNotice(''); setRecord(null); setRevision(null);
    const code = employeeCode.trim();
    if (!code || code.length > 20 || !dateRE.test(workDate)) {
      setError('Enter a valid employee code and work date.'); return;
    }
    setLookupBusy(true);
    setBusy(true);
    try {
      const employee = await resolveEmployeeByCode(code);
      if (!employee) { setError('Employee code not found within your authorized employee scope.'); return; }
      const id = employee.id;
      const response = await reportingApi.dailyAttendance(session, { date_from: workDate, date_to: workDate, employee_id: id, page: 1, limit: 20 });
      const selected = response.data.find(item => item.employee_id === id && item.work_date === workDate);
      if (!selected) { setError('No existing attendance record found for this employee and date.'); return; }
      if (!Number.isSafeInteger(selected.manual_revision) || selected.manual_revision < 0) {
        setError('Cannot verify attendance revision. Manual correction is disabled.'); return;
      }
      setRecord(selected); setRevision(selected.manual_revision);
      setClockIn(localInput(selected.clock_in)); setClockOut(localInput(selected.clock_out));
      setStatus(selected.status); setReason('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { onUnauthorized(); return; }
      setError(message(e));
    } finally { setBusy(false); setLookupBusy(false); }
  }
  async function correct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    if (!record || revision === null) { setError('Search and select an existing attendance record first.'); return; } 
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 1 || trimmedReason.length > 300) { setError('Correction reason must be 1–300 characters.'); return; }
    let inValue: string | null; let outValue: string | null;
    try { inValue = toInstant(clockIn); outValue = toInstant(clockOut); }
    catch (e) { setError(message(e)); return; }
    if (inValue && outValue && inValue > outValue) { setError('Clock Out must not be earlier than Clock In.'); return; }
    if (!(await confirmDialog({
      title: 'Confirm attendance correction',
      message: `Correct attendance for ${record.employee_name} (${record.emp_code}) on ${record.work_date}? This updates the stored attendance record and is audited.`,
      confirmText: 'Save correction',
    }))) return;
    setBusy(true);
    try {
      const response = await apiRequest<{ data: { revision: number; work_minutes: number; status: AttendanceStatus; clock_in: string | null; clock_out: string | null } }>('/api/v1/attendances/correct', {
        method: 'POST', headers: authorizationHeader(session),
        body: {employee_id: record.employee_id, work_date: record.work_date, clock_in: inValue, clock_out: outValue, status, reason: trimmedReason, expected_revision: revision},
      });
      if (!response?.data || !Number.isSafeInteger(response.data.revision)) throw new Error('Unexpected correction response. Refresh the attendance record.');
      const saved = response.data;
      setNotice(`Correction saved. Status: ${saved.status}. Worked: ${saved.work_minutes} minutes. Revision: ${saved.revision}.`);
      setRecord(null); setRevision(null); setReason('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { onUnauthorized(); return; }
      setError(message(e));
      if (e instanceof ApiError && e.status === 409) { setRecord(null); setRevision(null); }
    } finally { setBusy(false); }
  }
  return <div className="locations-management ta-manual-correction">
    <div className="title-row"><div><div className="page-kicker">ATTENDANCE / CORRECTION</div><h1>Manual Correction</h1><p>Correct an existing attendance record. Changes are audited; exceptions remain separate.</p></div></div>
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Find attendance</h3><p>Enter an employee code (not a database ID) and select one work date.</p></div></div>
      <form className="ta-correction-grid" onSubmit={search}>
        <label>Employee Code<input type="text" required maxLength={20} autoComplete="off" spellCheck={false} value={employeeCode} onChange={e => {setEmployeeCode(e.target.value);clearSelection();}} placeholder="e.g. P7C-E007" /></label>
        <label>Work Date<input type="date" required value={workDate} onChange={e => {setWorkDate(e.target.value);clearSelection();}} /></label>
        <div className="ta-correction-find-actions">
          <span className="ta-correction-find-hint">Enter the employee code printed in the employee profile.</span>
          <Button type="submit" variant="primary" disabled={busy || !employeeCode.trim()}><Search size={16}/> {lookupBusy ? 'Finding…' : 'Find record'}</Button>
        </div>
      </form>
    </section>
    {record && <section className="surface-card table-card"><div className="card-header table-head"><div><h3>{record.employee_name} · {record.work_date}</h3><p>Employee {record.emp_code} · Current revision {revision} · Source {record.source} · Current work minutes {record.work_minutes}</p></div></div>
      <form className="ta-correction-grid" onSubmit={correct}>
        <label>Clock In (browser local time)<input type="datetime-local" value={clockIn} onChange={e => setClockIn(e.target.value)}/></label>
        <label>Clock Out (browser local time)<input type="datetime-local" value={clockOut} onChange={e => setClockOut(e.target.value)}/></label>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value as AttendanceStatus)}>{statuses.map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></label>
        <label className="ta-correction-reason">Correction Reason<textarea required maxLength={300} rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain why the attendance must be corrected"/></label>
        <div className="ta-correction-actions"><Button type="button" variant="filter" disabled={busy} onClick={() => {setRecord(null);setRevision(null);}}><RefreshCw size={16}/> Cancel</Button><Button type="submit" variant="primary" disabled={busy}>Confirm correction</Button></div>
      </form>
      <p className="ta-correction-hint">Work minutes are calculated or maintained by the backend. This form does not accept work minutes directly. Refresh the record to see current totals.</p>
    </section>}
    {error && <div role="alert" className="locations-error">{error}</div>}
    {notice && <div role="status" className="ta-correction-notice">{notice}</div>}
  </div>;
}
