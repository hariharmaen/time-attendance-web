import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, ClipboardList, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { confirmDialog } from '../../components/confirmDialog';
import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';
import { employeesApi, type Employee } from '../employees/employees';
import { reasonsApi, type Reason } from './reasons';
import { employeeReasonPeriodsApi, type EmployeeReasonPeriod } from './employeeReasonPeriods';
import { unifiedEmployeeRequestsApi, type UnifiedEmployeeRequest, type UnifiedRequestFilters, type UnifiedRequestType } from './unifiedEmployeeRequests';
import { employeeReasonsApi, type EmployeeReason, type EmployeeReasonCreate, type RequestStatus } from './employeeReasons';

const PAGE_SIZE = 20;
const periodCategories = new Set(['LEAVE', 'SICK', 'PERMIT', 'OFFICIAL']);
const blank = (): EmployeeReasonCreate => ({ employee_id: 0, reason_code: '', reason_date: '', time_from: null, time_to: null, reference_no: null, remark: null });
const statusLabels: RequestStatus[] = ['pending', 'approved', 'rejected'];
const formatStatus = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const timeForInput = (value: string | null) => value ? value.slice(0, 5) : '';

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Access denied (403). Check employee_reasons permissions or employee location scope.';
    if (error.status === 404) return 'Request or employee not found within your permitted location scope.';
    if (error.status === 409) return 'Conflict (409). The reason is inactive, or the request is not allowed.';
    if (error.status === 400) return 'Validation failed (400). Check employee, date, reason, and time interval.';
    return error.message;
  }
  return 'Unable to complete the employee reason request.';
}

export function EmployeeReasonsPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<UnifiedRequestFilters>({});
  const [draftType, setDraftType] = useState<UnifiedRequestType | ''>('');
  const [draftEmployeeCode, setDraftEmployeeCode] = useState('');
  const [draftStatus, setDraftStatus] = useState<RequestStatus | ''>('');
  const [draftReason, setDraftReason] = useState('');
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [rows, setRows] = useState<UnifiedEmployeeRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [reasonsError, setReasonsError] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [periodKey, setPeriodKey] = useState(() => crypto.randomUUID());
  const [periodDetail, setPeriodDetail] = useState<EmployeeReasonPeriod | null>(null);
  const [editor, setEditor] = useState(false);
  const [form, setForm] = useState<EmployeeReasonCreate>(blank);
  const [saving, setSaving] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeePage, setEmployeePage] = useState<Employee[]>([]);
  const [employeeTotal, setEmployeeTotal] = useState(0);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [employeeError, setEmployeeError] = useState('');
  const [chosenEmployee, setChosenEmployee] = useState<Employee | null>(null);
  const [detail, setDetail] = useState<EmployeeReason | null>(null);
  const [detailEmployee, setDetailEmployee] = useState<Employee | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  const reload = useCallback(() => setRefreshKey(x => x + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    unifiedEmployeeRequestsApi.list(session, page, filters, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setRows(result.data); setTotal(result.meta.total);
      if (page > 1 && result.meta.total <= (page - 1) * PAGE_SIZE) setPage(Math.max(1,page-1));
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setRows([]); setTotal(0); setError(errorMessage(reason));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, page, filters, refreshKey, onUnauthorized]);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const loaded: Reason[] = [];
        for (let p = 1; p <= 100; p++) {
          const result = await reasonsApi.list(session, p, 100, { isActive: true }, controller.signal);
          if (controller.signal.aborted) return;
          loaded.push(...result.data);
          if (p * result.meta.limit >= result.meta.total) { setReasons(loaded); setReasonsError(''); return; }
          if (result.data.length === 0) throw new Error('Incomplete reason pagination.');
        }
        setReasonsError('Reason list exceeds the supported page limit.');
      } catch (reason) {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
        setReasonsError('Unable to load active Reasons. Check reasons.read permission.');
      }
    };
    void load();
    return () => controller.abort();
  }, [session, onUnauthorized]);

  useEffect(() => {
    if (!editor) return;
    const term = employeeSearch.trim();
    if (term.length < 2) {
      setEmployeePage([]); setEmployeeTotal(0); setEmployeeError(''); setEmployeeLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setEmployeeLoading(true); setEmployeeError('');
      employeesApi.search(session, term, controller.signal).then(result => {
        if (controller.signal.aborted) return;
        setEmployeePage(result.data); setEmployeeTotal(result.meta.total);
      }).catch(reason => {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
        setEmployeePage([]); setEmployeeTotal(0);
        setEmployeeError('Unable to search employees. Check employees.read permission and API version.');
      }).finally(() => { if (!controller.signal.aborted) setEmployeeLoading(false); });
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [session, editor, employeeSearch, onUnauthorized]);

  function openCreate() {
    setError(''); setNotice(''); setChosenEmployee(null); setForm(blank()); setEmployeeSearch(''); setEmployeePage([]); setEmployeeTotal(0); setPeriodStart(''); setPeriodEnd(''); setPeriodKey(crypto.randomUUID()); setEditor(true);
  }
  async function showDetail(id: number) {
    setError(''); setDetail(null); setDetailLoading(true); setDetailEmployee(null);
    try {
      const row = await employeeReasonsApi.get(session, id);
      setDetail(row);
      try {
        const employeeResult = await apiRequest<{ data: Employee }>(`/api/v1/employees/${row.employee_id}`, { headers: authorizationHeader(session) });
        if (employeeResult?.data && typeof employeeResult.data.emp_code === 'string' && typeof employeeResult.data.name === 'string') {
          setDetailEmployee(employeeResult.data);
        }
      } catch (reason) {
        if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
        // Employee directory is optional for viewing existing requests.
      }
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(errorMessage(reason));
    } finally { setDetailLoading(false); }
  }
  async function showPeriodDetail(id: number) {
    setError(''); setDetail(null); setPeriodDetail(null); setDetailLoading(true);
    try {
      setPeriodDetail(await employeeReasonPeriodsApi.get(session,id));
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(errorMessage(reason));
    } finally { setDetailLoading(false); }
  }
  async function decideRequest(kind: UnifiedRequestType, id: number, action: 'approve' | 'reject') {
    if (transitioning) return;
    const current = kind === 'period' ? periodDetail : detail;
    if (!current || current.id !== id || current.status !== 'pending') return;
    const label = kind === 'period'
      ? `${periodDetail?.start_date} to ${periodDetail?.end_date} (${periodDetail?.calendar_days} calendar days)`
      : detail?.reason_date || '';
    const agreed = await confirmDialog({
      title: `${action === 'approve' ? 'Approve' : 'Reject'} employee request?`,
      message: `Request #${id} · ${reasonName(current.reason_code)} · ${label}\n\n${kind === 'period' ? 'This decision applies to every date in the period.' : 'This decision applies to this single-day request.'} Attendance and payroll are not changed automatically.`,
      confirmText: action === 'approve' ? 'Approve request' : 'Reject request',
      destructive: action === 'reject',
    });
    if (!agreed) return;
    setTransitioning(true); setError(''); setNotice('');
    try {
      if (kind === 'period') {
        const updated = await employeeReasonPeriodsApi.transition(session, id, action);
        setPeriodDetail(updated);
      } else {
        const updated = await employeeReasonsApi.transition(session, id, action);
        setDetail(updated);
      }
      setNotice(`Request #${id} ${action === 'approve' ? 'approved' : 'rejected'} successfully.`);
      reload();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      if (reason instanceof ApiError && reason.status === 409) {
        setError('This request is no longer pending. Refresh and open its latest details.');
      } else {
        setError(errorMessage(reason));
      }
    } finally { setTransitioning(false); }
  }
  const selectedReason = reasons.find(r => r.code === form.reason_code);
  const isPeriodReason = !!selectedReason?.category_code && periodCategories.has(selectedReason.category_code.toUpperCase());
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!chosenEmployee || form.employee_id !== chosenEmployee.id || !form.reason_code || (!isPeriodReason && !form.reason_date)) {
      setError('Choose an employee, active Reason, and date.'); return;
    }
    if (isPeriodReason && (!periodStart || !periodEnd || periodStart > periodEnd)) {
      setError('Start Date and End Date are required and must be in order.'); return;
    }
    if (isPeriodReason && (Date.parse(periodEnd) - Date.parse(periodStart)) / 86400000 > 365) {
      setError('Maximum period is 366 calendar days.'); return;
    }
    if (!isPeriodReason && (form.time_from === null) !== (form.time_to === null)) {
      setError('Time From and Time To must either both be filled or both be empty.'); return;
    }
    if (!isPeriodReason && form.time_from && form.time_to && form.time_from >= form.time_to) {
      setError('Time From must be earlier than Time To on the same date.'); return;
    }
    const payload: EmployeeReasonCreate = {
      ...form,
      time_from: form.time_from ? `${form.time_from}:00` : null,
      time_to: form.time_to ? `${form.time_to}:00` : null,
      reference_no: form.reference_no?.trim() || null,
      remark: form.remark?.trim() || null,
    };
    setSaving(true); setError(''); setNotice('');
    try {
      if (isPeriodReason) {
        await employeeReasonPeriodsApi.create(session, {
          request_key: periodKey,
          employee_id: form.employee_id,
          reason_code: form.reason_code,
          start_date: periodStart,
          end_date: periodEnd,
          reference_no: payload.reference_no,
          remark: payload.remark,
        });
        setNotice('Period request created as one Pending request. Calendar days are not leave balance.');
        setPage(1);
      } else {
        await employeeReasonsApi.create(session, payload);
        setNotice('Employee Reason created with Pending status.');
        setPage(1);
      }
      setEditor(false); reload();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(errorMessage(reason));
    } finally { setSaving(false); }
  }
  const reasonName = (code: string) => reasons.find(item => item.code === code)?.name ?? code;
  return <div className="locations-management ta-employee-reasons">
    <div className="title-row"><div><div className="page-kicker">REQUESTS / EMPLOYEE REASONS</div><h1>Employee Reasons</h1><p>Submit and review employee requests, then approve or reject pending requests.</p></div>
      <div className="title-actions"><Button variant="filter" onClick={reload}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={openCreate}><Plus size={16}/> New request</Button></div></div>
    <div className="locations-guidance"><ClipboardList size={17}/> Requests do not automatically change attendance, exceptions, or payroll.</div>
    {notice && <div role="status" className="locations-notice">{notice}</div>}
    {error && <div role="alert" className="locations-error"><AlertCircle size={16}/>{error}</div>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Employee requests</h3><p>Single-day and period requests · {total} records</p></div>
      <div className="ta-er-filters">
      <label>Type<select aria-label="Filter request type" value={draftType} onChange={e=>setDraftType(e.target.value as UnifiedRequestType | '')}><option value="">All</option><option value="single">Single day</option><option value="period">Period</option></select></label>
      <label>Employee code<input aria-label="Filter employee code" maxLength={20} placeholder="e.g. P7C-E007" value={draftEmployeeCode} onChange={e=>setDraftEmployeeCode(e.target.value)}/></label>
      <label>Status<select aria-label="Filter request status" value={draftStatus} onChange={e=>setDraftStatus(e.target.value as RequestStatus | '')}><option value="">All</option>{statusLabels.map(s=><option key={s} value={s}>{formatStatus(s)}</option>)}</select></label>
      <label>Reason<select aria-label="Filter reason" value={draftReason} onChange={e=>setDraftReason(e.target.value)}><option value="">All</option>{reasons.map(r=><option key={r.code} value={r.code}>{r.name}</option>)}</select></label>
      <label>From<input type="date" aria-label="Filter from date" value={draftFrom} onChange={e=>setDraftFrom(e.target.value)}/></label>
      <label>To<input type="date" aria-label="Filter to date" value={draftTo} onChange={e=>setDraftTo(e.target.value)}/></label>
      <Button variant="filter" onClick={()=>{if(draftFrom && draftTo && draftFrom > draftTo){setError('From date cannot be later than To date.');return;}setFilters({request_type:draftType||undefined,employee_code:draftEmployeeCode.trim()||undefined,status:draftStatus||undefined,reason_code:draftReason||undefined,date_from:draftFrom||undefined,date_to:draftTo||undefined});setError('');setPage(1);}}>Apply</Button>
      <Button variant="filter" onClick={()=>{setDraftType('');setDraftEmployeeCode('');setDraftStatus('');setDraftReason('');setDraftFrom('');setDraftTo('');setFilters({});setPage(1);}}>Clear</Button></div></div>
      {reasonsError && <div className="locations-guidance">{reasonsError}</div>}
      {loading ? <div className="locations-loading">Loading employee requests...</div> : <div className="table-scroll"><table><thead><tr><th>REQUEST</th><th>EMPLOYEE</th><th>REASON</th><th>TYPE</th><th>PERIOD</th><th>STATUS</th><th>REFERENCE</th><th>ACTIONS</th></tr></thead><tbody>
        {rows.map(row=><tr key={`${row.request_type}-${row.id}`}><td>#{row.id}</td><td><strong>{row.emp_code}</strong><div>{row.employee_name}</div></td><td>{row.reason_name}</td><td>{row.request_type === 'period' ? 'Period' : 'Single day'}</td><td>{row.start_date === row.end_date ? row.start_date : `${row.start_date} – ${row.end_date}`}<div className="ta-er-employee-help">{row.calendar_days} calendar {row.calendar_days === 1 ? 'day' : 'days'}</div></td><td><span className={row.status==='approved'?'locations-active':'locations-inactive'}>{formatStatus(row.status)}</span></td><td>{row.reference_no||'—'}</td><td><div className="locations-actions"><button type="button" onClick={()=>{if(row.request_type==='period'){setPeriodDetail(null);void showPeriodDetail(row.id);}else{void showDetail(row.id);}}}>Details</button></div></td></tr>)}
      </tbody></table>{!rows.length && <EmptyState title="No employee requests" description="Create a request or change the filters."/>}</div>}
      <div className="table-foot"><span>Page {page} · {total} total</span><div className="locations-pagination"><button aria-label="Previous request page" disabled={loading||page===1} onClick={()=>setPage(x=>x-1)}><ChevronLeft size={15}/></button><button aria-label="Next request page" disabled={loading||page*PAGE_SIZE>=total} onClick={()=>setPage(x=>x+1)}><ChevronRight size={15}/></button></div></div>
    </section>
    {periodDetail && <div className="locations-backdrop"><section className="locations-dialog ta-er-dialog" role="dialog" aria-modal="true" aria-labelledby="er-period-detail"><h2 id="er-period-detail">Period request #{periodDetail.id}</h2><div className="ta-er-detail">
      <div><b>Reason</b><span>{reasonName(periodDetail.reason_code)}</span></div>
      <div><b>Start Date</b><span>{periodDetail.start_date}</span></div><div><b>End Date</b><span>{periodDetail.end_date}</span></div>
      <div><b>Calendar days</b><span>{periodDetail.calendar_days} (not leave entitlement)</span></div>
      <div><b>Status</b><span>{formatStatus(periodDetail.status)}</span></div>
      <div><b>Reference</b><span>{periodDetail.reference_no || '—'}</span></div><div><b>Remark</b><span>{periodDetail.remark || '—'}</span></div>
      <div><b>Submitted by</b><span>{periodDetail.created_by_name || (periodDetail.created_by ? 'Unknown user' : '—')}</span></div>
      <div><b>Reviewed by</b><span>{periodDetail.reviewed_by_name || (periodDetail.reviewed_by ? 'Unknown user' : '—')}</span></div>
      </div><div className="locations-dialog-actions">
        <Button variant="filter" disabled={transitioning} onClick={()=>setPeriodDetail(null)}>Close</Button>
        {periodDetail.status === 'pending' && <>
          <Button variant="filter" disabled={transitioning} onClick={()=>void decideRequest('period', periodDetail.id, 'reject')}>Reject</Button>
          <Button variant="primary" disabled={transitioning} onClick={()=>void decideRequest('period', periodDetail.id, 'approve')}>{transitioning ? 'Processing...' : 'Approve'}</Button>
        </>}
      </div></section></div>}
    {detailLoading && <div className="locations-guidance" role="status">Loading request details...</div>}
    {detail && <div className="locations-backdrop"><section className="locations-dialog ta-er-dialog" role="dialog" aria-modal="true" aria-labelledby="er-detail-title"><h2 id="er-detail-title">Request #{detail.id}</h2><div className="ta-er-detail">
      <div><b>Employee</b><span>{detailEmployee ? `${detailEmployee.emp_code} — ${detailEmployee.name}` : 'Identity unavailable (requires employees.read)'}</span></div>
      <div><b>Reason</b><span>{reasonName(detail.reason_code)}</span></div><div><b>Date</b><span>{detail.reason_date}</span></div><div><b>Time</b><span>{detail.time_from ? `${detail.time_from} – ${detail.time_to}` : 'Full day / unspecified'}</span></div><div><b>Status</b><span>{formatStatus(detail.status)}</span></div>
      <div><b>Reference</b><span>{detail.reference_no || '—'}</span></div><div><b>Remark</b><span>{detail.remark || '—'}</span></div><div><b>Submitted by</b><span>{detail.created_by_name || (detail.created_by ? 'Unknown user' : '—')}</span></div><div><b>Reviewed by</b><span>{detail.approved_by_name || (detail.approved_by ? 'Unknown user' : '—')}</span></div><div><b>Reviewed at</b><span>{detail.approved_at || '—'}</span></div>
      </div><div className="locations-dialog-actions">
        <Button variant="filter" disabled={transitioning} onClick={()=>setDetail(null)}>Close</Button>
        {detail.status === 'pending' && <>
          <Button variant="filter" disabled={transitioning} onClick={()=>void decideRequest('single', detail.id, 'reject')}>Reject</Button>
          <Button variant="primary" disabled={transitioning} onClick={()=>void decideRequest('single', detail.id, 'approve')}>{transitioning ? 'Processing...' : 'Approve'}</Button>
        </>}
      </div></section></div>}
    {editor && <div className="locations-backdrop"><section className="locations-dialog ta-er-dialog" role="dialog" aria-modal="true" aria-labelledby="er-create-title"><h2 id="er-create-title">New employee request</h2><p>Search by employee code or name. Only authorized employees are returned.</p>
      <form onSubmit={save}><div className="ta-er-employee-field"><label htmlFor="er-employee-search">Employee *</label>
        <div className="ta-er-employee-picker">
          <input id="er-employee-search" type="search" autoComplete="off" maxLength={80}
            aria-describedby="er-employee-help" aria-controls="er-employee-results"
            placeholder="Employee code or name" value={employeeSearch}
            onChange={event => {
              setEmployeeSearch(event.target.value); setEmployeePage([]); setEmployeeTotal(0);
              setEmployeeLoading(false); setEmployeeError('');
              setChosenEmployee(null); setForm(value => ({ ...value, employee_id: 0 }));
            }}/>
          {employeeSearch.trim().length >= 2 && !chosenEmployee && <div id="er-employee-results" className="ta-er-employee-popover" role="group" aria-label="Employee search results">
            {employeeLoading ? <div className="ta-er-employee-result-message">Searching employees...</div>
              : employeeError ? <div className="ta-er-employee-result-message ta-er-employee-result-error" role="alert">{employeeError}</div>
              : employeePage.length ? <>
                <div className="ta-er-employee-list">{employeePage.map(employee => <button type="button" key={employee.id}
                  onClick={() => { setChosenEmployee(employee); setForm(value => ({ ...value, employee_id: employee.id })); }}>
                  <strong>{employee.emp_code}</strong><span>{employee.name}</span>
                </button>)}</div>
                <div className="ta-er-employee-result-meta">{employeeTotal > 10 ? `Showing 10 of ${employeeTotal} matches. Refine your search.` : `${employeeTotal} matching ${employeeTotal === 1 ? 'employee' : 'employees'}`}</div>
              </> : <div className="ta-er-employee-result-message">{employeeTotal === 0 ? 'No matching employees.' : 'Search for an employee.'}</div>}
          </div>}
        </div>
        <div id="er-employee-help" className={chosenEmployee ? 'ta-er-employee-help ta-er-employee-confirmed' : 'ta-er-employee-help'} aria-live="polite">
          {chosenEmployee ? `Selected: ${chosenEmployee.emp_code} — ${chosenEmployee.name}`
            : employeeSearch.trim().length < 2 ? 'Type at least 2 characters to search.'
            : 'Select an employee from the search results.'}
        </div>
      </div>
      <label>Reason *<select required value={form.reason_code} onChange={e=>setForm(v=>({...v,reason_code:e.target.value}))}><option value="">Select active Reason</option>{reasons.map(reason=><option key={reason.code} value={reason.code}>{reason.name} ({reason.code})</option>)}</select></label>
      {isPeriodReason ? <>
        <div className="ta-er-time-grid"><label>Start Date *<input type="date" required value={periodStart} onChange={e=>setPeriodStart(e.target.value)}/></label>
          <label>End Date *<input type="date" required min={periodStart||undefined} value={periodEnd} onChange={e=>setPeriodEnd(e.target.value)}/></label></div>
        <div className="ta-er-employee-help">One request for the entire period. Calendar days include weekends and holidays; leave entitlement is not calculated.</div>
      </> : <>
        <label>Reason date *<input type="date" required value={form.reason_date} onChange={e=>setForm(v=>({...v,reason_date:e.target.value}))}/></label>
        <div className="ta-er-time-grid"><label>Time from (optional)<input type="time" value={timeForInput(form.time_from)} onChange={e=>setForm(v=>({...v,time_from:e.target.value||null}))}/></label><label>Time to (optional)<input type="time" value={timeForInput(form.time_to)} onChange={e=>setForm(v=>({...v,time_to:e.target.value||null}))}/></label></div>
      </>}
      <label>Reference no. (optional)<input maxLength={40} value={form.reference_no||''} onChange={e=>setForm(v=>({...v,reference_no:e.target.value||null}))}/></label>
      <label>Remark (optional)<textarea rows={3} maxLength={200} value={form.remark||''} onChange={e=>setForm(v=>({...v,remark:e.target.value||null}))}/></label>
      {error && <div className="locations-error" role="alert">{error}</div>}
      <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={saving} onClick={()=>{setEditor(false);setError('');}}>Cancel</Button><Button variant="primary" type="submit" disabled={saving||!chosenEmployee||!form.reason_code||!!reasonsError}>{saving?'Saving...':'Create request'}</Button></div></form>
    </section></div>}
  </div>;
}
