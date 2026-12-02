import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { exceptionsApi, type AttendanceException, type ExceptionFilters, type ExceptionStatus, type ExceptionType, type ResolutionType } from './exceptions';

const statusOptions: ExceptionStatus[] = ['open','acknowledged','resolved','ignored'];
const typeOptions: ExceptionType[] = ['unauthorized_device','shift_mismatch','missing_punch','duplicate_punch','out_of_schedule','other'];
const resolutionOptions: ResolutionType[] = ['manual_approve','manual_correct','reject','link_swap'];
const readable = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const employeeLabel = (item: AttendanceException): string => {
  if (!item.emp_code && !item.employee_name) return 'Unassigned';
  return [item.emp_code, item.employee_name].filter(Boolean).join(' — ');
};
type Action = 'acknowledge' | 'resolve' | 'ignore';
type Pending = { action: Action; item: AttendanceException };
function message(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 401) return 'Session expired.';
    if (reason.status === 403) return 'Access denied. Exception permission or location scope is insufficient.';
    if (reason.status === 404) return 'Exception not found or outside your location scope.';
    if (reason.status === 409) return 'Exception status changed or transition is not allowed. Refresh and review the record.';
    if (reason.status === 400) return 'Invalid request. Review the selected action and note.';
    return reason.message;
  }
  return 'Unable to load or update attendance exceptions.';
}
export function ExceptionsPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [filters, setFilters] = useState<ExceptionFilters>({ status: 'open' });
  const [draftStatus, setDraftStatus] = useState<ExceptionStatus | ''>('open');
  const [draftType, setDraftType] = useState<ExceptionType | ''>('');
  const [draftDate, setDraftDate] = useState('');
  const [draftEmployee, setDraftEmployee] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AttendanceException[]>([]);
  const [total, setTotal] = useState(0);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [detail, setDetail] = useState<AttendanceException | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [resolution, setResolution] = useState<ResolutionType>('manual_approve');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const maxPage = Math.max(1, Math.ceil(total / 20));
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    exceptionsApi.list(session, page, filters, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setRows(result.data); setTotal(result.meta.total);
      if (page > 1 && (page - 1) * 20 >= result.meta.total) setPage(1);
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setRows([]); setTotal(0); setError(message(reason));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, onUnauthorized, page, filters, reload]);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draftDate && (!/^\d{4}-\d{2}-\d{2}$/.test(draftDate) || Number.isNaN(Date.parse(`${draftDate}T00:00:00Z`)))) { setError('Enter a valid work date.'); return; }
    const employee = draftEmployee.trim();
    if (employee && (employee.length > 20 || !/^[A-Za-z0-9._-]+$/.test(employee))) { setError('Enter a valid employee code (up to 20 letters, numbers, dots, hyphens or underscores).'); return; }
    setPage(1); setError('');
    setFilters({ status: draftStatus || undefined, exception_type: draftType || undefined, work_date: draftDate || undefined, employee_code: employee || undefined });
  }
  async function view(item: AttendanceException) {
    setDetailLoading(true); setError('');
    try { setDetail(await exceptionsApi.detail(session, item.id)); }
    catch (reason) { if (reason instanceof ApiError && reason.status === 401) onUnauthorized(); else setError(message(reason)); }
    finally { setDetailLoading(false); }
  }
  function begin(item: AttendanceException, action: Action) { setPending({ item, action }); setResolution('manual_approve'); setNote(''); setError(''); setNotice(''); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!pending || busy) return;
    if (note.length > 300) { setError('Note must be 300 characters or fewer.'); return; }
    setBusy(true); setError('');
    try {
      if (pending.action === 'acknowledge') await exceptionsApi.acknowledge(session, pending.item.id);
      if (pending.action === 'resolve') await exceptionsApi.resolve(session, pending.item.id, resolution, note.trim() || null);
      if (pending.action === 'ignore') await exceptionsApi.ignore(session, pending.item.id, note.trim() || null);
      setNotice(`${readable(pending.action)} completed.`);
      setPending(null); setDetail(null); setReload(n => n + 1);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(message(reason));
    } finally { setBusy(false); }
  }
  return <div className="locations-management ta-exceptions">
    <div className="title-row"><div><div className="page-kicker">ATTENDANCE / EXCEPTIONS</div><h1>Exceptions</h1><p>Review and handle attendance exceptions. Status actions do not modify attendance punches or times.</p></div>
      <div className="title-actions"><Button variant="filter" disabled={loading || busy} onClick={() => setReload(n => n + 1)}><RefreshCw size={16}/> Refresh</Button></div></div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Exception queue</h3><p>Server-side pagination · {total} records</p></div></div>
      <form className="ta-exceptions-filters" onSubmit={apply}>
        <label>Status<select value={draftStatus} onChange={e => setDraftStatus(e.target.value as ExceptionStatus | '')}><option value="">All statuses</option>{statusOptions.map(s => <option key={s} value={s}>{readable(s)}</option>)}</select></label>
        <label>Type<select value={draftType} onChange={e => setDraftType(e.target.value as ExceptionType | '')}><option value="">All types</option>{typeOptions.map(t => <option key={t} value={t}>{readable(t)}</option>)}</select></label>
        <label>Work date<input type="date" value={draftDate} onChange={e => setDraftDate(e.target.value)}/></label>
        <label>Employee Code<input type="text" maxLength={20} autoComplete="off" placeholder="e.g. P7C-E007 (optional)" value={draftEmployee} onChange={e => setDraftEmployee(e.target.value)}/></label>
        <Button variant="primary" type="submit" disabled={loading}>Apply filters</Button>
      </form>
      {error && !pending && <div className="locations-error" role="alert">{error}</div>}
      {loading ? <p className="locations-loading">Loading exceptions…</p> : rows.length === 0 ? <EmptyState title="No exceptions found" description="No exceptions match these filters."/> :
        <div className="table-scroll"><table><thead><tr><th>DATE</th><th>EMPLOYEE</th><th>EXCEPTION</th><th>SEVERITY</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{rows.map(item => <tr key={item.id}>
          <td>{item.work_date ?? '—'}</td><td>{employeeLabel(item)}</td><td><b>{item.title}</b><div className="ta-exceptions-muted">{readable(item.exception_type)}</div></td><td>{readable(item.severity)}</td><td>{readable(item.status)}</td>
          <td><div className="locations-actions"><button type="button" onClick={() => view(item)} disabled={detailLoading || busy}>Details</button>
            {item.status === 'open' && <button type="button" onClick={() => begin(item,'acknowledge')} disabled={busy}>Acknowledge</button>}
            {(item.status === 'open' || item.status === 'acknowledged') && <><button type="button" onClick={() => begin(item,'resolve')} disabled={busy}>Resolve</button><button type="button" onClick={() => begin(item,'ignore')} disabled={busy}>Ignore</button></>}
          </div></td></tr>)}</tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {maxPage} · {total} records</span><div className="locations-pagination"><button type="button" aria-label="Previous page" disabled={loading || page <= 1} onClick={() => setPage(p => Math.max(1,p-1))}><ChevronLeft size={17}/></button><button type="button" aria-label="Next page" disabled={loading || page >= maxPage} onClick={() => setPage(p => p+1)}><ChevronRight size={17}/></button></div></div>
    </section>
    {detail && <div className="locations-backdrop"><section className="locations-dialog ta-exceptions-dialog" role="dialog" aria-modal="true" aria-labelledby="exception-detail-title"><h2 id="exception-detail-title">Exception details</h2><div className="ta-exceptions-detail">
      <div><b>Exception ID</b><span>#{detail.id}</span></div><div><b>Employee</b><span>{employeeLabel(detail)}</span></div><div><b>Work date</b><span>{detail.work_date ?? '—'}</span></div><div><b>Type</b><span>{readable(detail.exception_type)}</span></div><div><b>Severity</b><span>{readable(detail.severity)}</span></div><div><b>Status</b><span>{readable(detail.status)}</span></div><div><b>Title</b><span>{detail.title}</span></div><div><b>Description</b><span>{detail.description ?? '—'}</span></div><div><b>Attendance ID</b><span>{detail.attendance_id ?? '—'}</span></div><div><b>Device ID</b><span>{detail.device_id ?? '—'}</span></div><div><b>Resolution</b><span>{detail.resolution_type ? readable(detail.resolution_type) : '—'}</span></div><div><b>Note</b><span>{detail.resolution_note ?? '—'}</span></div><div><b>Resolved by</b><span>{detail.resolved_by_name || (detail.resolved_by ? 'Unknown user' : '—')}</span></div>
    </div><div className="locations-dialog-actions"><Button variant="filter" onClick={() => setDetail(null)}>Close</Button></div></section></div>}
    {pending && <div className="locations-backdrop"><section className="locations-dialog ta-exceptions-dialog" role="dialog" aria-modal="true" aria-labelledby="exception-action-title"><h2 id="exception-action-title">{readable(pending.action)} exception #{pending.item.id}?</h2><p>{pending.item.title}</p><p>Changing the exception status does not correct recorded attendance.</p>
      <form onSubmit={submit}>{pending.action === 'resolve' && <label>Resolution type<select value={resolution} onChange={e => setResolution(e.target.value as ResolutionType)}>{resolutionOptions.map(option => <option key={option} value={option}>{readable(option)}</option>)}</select></label>}
        {pending.action !== 'acknowledge' && <label>Resolution note (optional, max 300 characters)<textarea rows={3} maxLength={300} value={note} onChange={e => setNote(e.target.value)}/></label>}
        {error && <div className="locations-error" role="alert">{error}</div>}
        <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={busy} onClick={() => {setPending(null);setError('');}}>Cancel</Button><Button variant="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : `Confirm ${pending.action}`}</Button></div>
      </form></section></div>}
  </div>;
}
