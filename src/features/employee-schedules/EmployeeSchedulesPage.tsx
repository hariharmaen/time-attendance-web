import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Plus, RefreshCw, UsersRound } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader } from '../auth/auth';
import { levelsApi, type OrganizationLevel } from '../levels/levels';
import './assignmentFilters.css';
import type { AuthSession } from '../auth/auth';
import { employeesApi, type Employee } from '../employees/employees';
import { schedulesApi, type Schedule } from '../schedules/schedules';
import { BulkAssignmentPanel } from './BulkAssignmentPanel';
import { employeeSchedulesApi, type AssignmentFilters, type EmployeeSchedule, type EmployeeSchedulePayload } from './employeeSchedules';

const PAGE_SIZE = 20;
const MAX_LOOKUP_PAGES = 20;
const blank: EmployeeSchedulePayload = { employee_id: 0, schedule_id: 0, effective_from: '', effective_to: null };
type Editor = { mode: 'create' } | { mode: 'edit'; row: EmployeeSchedule };

function errorMessage(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied (403). Employee schedule permission or location scope is insufficient.';
    if (reason.status === 404) return 'Assignment not found. Refresh the list.';
    if (reason.status === 409) return 'Assignment conflict (409). Check overlapping effective date ranges for this employee.';
    if (reason.status === 400) return 'Invalid assignment (400). Check employee, schedule and effective dates.';
    return reason.message;
  }
  return 'Unable to complete the assignment request.';
}
function validateDates(payload: EmployeeSchedulePayload): string {
  if (!Number.isSafeInteger(payload.employee_id) || payload.employee_id < 1) return 'Select an employee.';
  if (!Number.isSafeInteger(payload.schedule_id) || payload.schedule_id < 1) return 'Select a schedule.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.effective_from) || !Number.isFinite(Date.parse(`${payload.effective_from}T00:00:00Z`))) return 'Enter a valid start date.';
  if (payload.effective_to !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(payload.effective_to) || !Number.isFinite(Date.parse(`${payload.effective_to}T00:00:00Z`)) || payload.effective_to < payload.effective_from)) return 'End date must be on or after start date.';
  return '';
}

export function EmployeeSchedulesPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [rows, setRows] = useState<EmployeeSchedule[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [lookupError, setLookupError] = useState('');
  const [lookupsLoading, setLookupsLoading] = useState(true);
  const [lookupsTruncated, setLookupsTruncated] = useState(false);
  const [levels, setLevels] = useState<OrganizationLevel[]>([]);
  const [filterLevel, setFilterLevel] = useState('');
  const [employeeQuery, setEmployeeQuery] = useState('');
  const [employeeMatches, setEmployeeMatches] = useState<Employee[]>([]);
  const [employeeMatchTotal, setEmployeeMatchTotal] = useState(0);
  const [employeeSearching, setEmployeeSearching] = useState(false);
  const [employeeMatchError, setEmployeeMatchError] = useState('');
  const [filterEmployeeLabel, setFilterEmployeeLabel] = useState('');
  const [filterEmployee, setFilterEmployee] = useState('');
  const [filterSchedule, setFilterSchedule] = useState('');
  const [activeOn, setActiveOn] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [form, setForm] = useState<EmployeeSchedulePayload>({ ...blank });
  const [confirmDelete, setConfirmDelete] = useState<EmployeeSchedule | null>(null);
  const refresh = useCallback(() => setReload(n => n + 1), []);
  const failure = (reason: unknown, setter: (text: string) => void) => {
    if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
    setter(errorMessage(reason));
  };
  const filters: AssignmentFilters = useMemo(() => ({
    level_id: filterLevel ? Number(filterLevel) : undefined,
    employee_id: filterEmployee ? Number(filterEmployee) : undefined,
    schedule_id: filterSchedule ? Number(filterSchedule) : undefined,
    active_on: activeOn || undefined,
  }), [filterLevel, filterEmployee, filterSchedule, activeOn]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    employeeSchedulesApi.list(session, page, filters, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setRows(result.data); setTotal(result.meta.total);
      if (page > 1 && (page - 1) * PAGE_SIZE >= result.meta.total) setPage(p => Math.max(1, p - 1));
    }).catch(reason => {
      if (!controller.signal.aborted) { setRows([]); setTotal(0); failure(reason, setError); }
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, page, filters, reload]);

  useEffect(() => {
    const controller = new AbortController();
    setLookupsLoading(true); setLookupError('');
    const loadLookups = async () => {
      const es: Employee[] = []; const ss: Schedule[] = [];
      let truncated = false;
      // Do not load the entire employee directory just to render the page.
      // Use the new bulk picker for large groups; the legacy single selector
      // keeps only a small, explicitly bounded first page.
      const firstEmployeePage = await employeesApi.list(session, 1, { status: 'active' }, controller.signal);
      es.push(...firstEmployeePage.data);
      if (firstEmployeePage.meta.total > firstEmployeePage.data.length) truncated = true;
      for (let index = 1; index <= MAX_LOOKUP_PAGES; index++) {
        const result = await schedulesApi.list(session, index, 20, controller.signal);
        ss.push(...result.data);
        if (index * result.meta.limit >= result.meta.total) break;
        if (index === MAX_LOOKUP_PAGES) truncated = true;
      }
      if (!controller.signal.aborted) {
        setEmployees(es); setSchedules(ss); setLookupsTruncated(truncated);
      }
    };
    loadLookups().catch(reason => {
      if (!controller.signal.aborted) failure(reason, setLookupError);
    }).finally(() => { if (!controller.signal.aborted) setLookupsLoading(false); });
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Lookup is intentionally scoped, debounced and limited to a single server page.
  // Never fetch all employees for the table's filter dropdown.
  useEffect(() => {
    const abort = new AbortController();
    levelsApi.listAll(session, abort.signal).then(data => {
      if (!abort.signal.aborted) setLevels(data);
    }).catch(reason => { if (!abort.signal.aborted) failure(reason, setEmployeeMatchError); });
    return () => abort.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    const term = employeeQuery.trim();
    // Load the first server page immediately when the organization level changes.
    // Search remains optional for large levels, and never loads the full directory.
    if (term.length === 1) {
      setEmployeeMatches([]); setEmployeeMatchTotal(0); setEmployeeSearching(false);
      return;
    }
    const abort = new AbortController();
    setEmployeeSearching(true);
    setEmployeeMatchError('');
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ page: '1', limit: '20', status: 'active' });
      if (term.length >= 2) query.set('search', term);
      if (filterLevel) query.set('level_id', filterLevel);
      apiRequest<{ data: Employee[]; meta: { total: number } }>('/api/v1/employees', {
        headers: authorizationHeader(session), query, signal: abort.signal,
      }).then(result => {
        if (!abort.signal.aborted) { setEmployeeMatches(result.data); setEmployeeMatchTotal(result.meta.total); }
      }).catch(reason => {
        if (!abort.signal.aborted) { setEmployeeMatches([]); failure(reason, setEmployeeMatchError); }
      }).finally(() => { if (!abort.signal.aborted) setEmployeeSearching(false); });
    }, term.length >= 2 ? 350 : 0);
    return () => { clearTimeout(timer); abort.abort(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, filterLevel, employeeQuery]);

  const employeeNames = useMemo(() => new Map(employees.map(e => [e.id, `${e.emp_code} — ${e.name}`])), [employees]);
  const scheduleNames = useMemo(() => new Map(schedules.map(s => [s.id, `${s.code} — ${s.name}`])), [schedules]);
  const changeLevel = (level: string) => {
    setFilterLevel(level);
    setFilterEmployee(''); setFilterEmployeeLabel(''); setEmployeeQuery('');
    setEmployeeMatches([]); setEmployeeMatchTotal(0); setPage(1);
  };
  const changeFilter = (field: 'employee'|'schedule'|'date', value: string) => {
    if (field === 'employee') setFilterEmployee(value);
    if (field === 'schedule') setFilterSchedule(value);
    if (field === 'date') setActiveOn(value);
    setPage(1);
  };
  function startCreate() { setForm({ ...blank }); setError(''); setEditor({ mode: 'create' }); }
  function startEdit(row: EmployeeSchedule) {
    setForm({ employee_id: row.employee_id, schedule_id: row.schedule_id, effective_from: row.effective_from, effective_to: row.effective_to });
    setError(''); setEditor({ mode: 'edit', row });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editor || busy) return;
    const issue = validateDates(form);
    if (issue) { setError(issue); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      if (editor.mode === 'create') await employeeSchedulesApi.create(session, form);
      else await employeeSchedulesApi.update(session, editor.row.id, form);
      setEditor(null); setNotice('Employee schedule assignment saved.');
      if (editor.mode === 'create') setPage(1);
      refresh();
    } catch (reason) { failure(reason, setError); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!confirmDelete || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await employeeSchedulesApi.remove(session, confirmDelete.id);
      setConfirmDelete(null); setNotice('Employee schedule assignment removed.'); refresh();
    } catch (reason) { failure(reason, setError); setConfirmDelete(null); }
    finally { setBusy(false); }
  }

  return <div className="locations-management employee-schedules-page">
    <div className="title-row">
      <div><div className="page-kicker">SCHEDULING / ASSIGNMENTS</div><h1>Employee Schedules</h1><p>Assign a work schedule to an employee for an effective date range.</p></div>
      <div className="title-actions"><Button variant="filter" onClick={refresh} disabled={loading}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={()=>setBulkOpen(true)}><UsersRound size={16}/> Bulk assignment</Button><Button variant="filter" onClick={startCreate} disabled={lookupsLoading || !!lookupError || employees.length === 0 || schedules.length === 0}><Plus size={16}/> Add assignment</Button></div>
    </div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {lookupError && <div className="locations-error" role="alert"><AlertCircle size={17}/>{lookupError}</div>}
    {lookupsTruncated && <div className="locations-error" role="status">The single-assignment employee selector shows only the first page. Use Bulk assignment to work with a full organization level. Some schedule options may also be truncated.</div>}
    <section className="surface-card table-card">
      <div className="card-header table-head"><div><h3>Schedule assignments</h3><p>Server pagination · {total} records</p></div></div>
      <div className="locations-filters assignment-filters-level">
        <label>Organization Level <select value={filterLevel} onChange={e => changeLevel(e.target.value)}><option value="">All levels</option>{levels.map(level => <option key={level.id} value={level.id}>{level.code} — {level.name}</option>)}</select></label>
        <div className="assignment-employee-filter">
          <label htmlFor="assignment-employee-search">Employee</label>
          <select id="assignment-employee-select" aria-label="Filter by employee" value={filterEmployee} disabled={employeeSearching && employeeMatches.length === 0} onChange={event => {const id=event.target.value;setFilterEmployee(id);setFilterEmployeeLabel(employeeMatches.find(item=>String(item.id)===id)?.emp_code ?? filterEmployeeLabel);setPage(1);}}>
            <option value="">All employees</option>
            {filterEmployee && !employeeMatches.some(e=>String(e.id)===filterEmployee) && <option value={filterEmployee}>{filterEmployeeLabel || `Selected employee #${filterEmployee}`}</option>}
            {employeeMatches.map(e => <option value={e.id} key={e.id}>{e.emp_code} — {e.name}</option>)}
          </select>
          {(employeeMatchTotal > 20 || employeeQuery.length > 0) && <input id="assignment-employee-search" type="search" aria-label="Search employee code or name" autoComplete="off" placeholder="Search code or name..." value={employeeQuery} onChange={event => {setEmployeeQuery(event.target.value);setFilterEmployee('');setFilterEmployeeLabel('');setPage(1);}} />}
          <span className="assignment-employee-hint" role="status">{employeeMatchError || (employeeSearching ? 'Loading employees...' : employeeQuery.trim().length === 1 ? 'Enter another character to search.' : `${employeeMatchTotal} employees${employeeMatchTotal > 20 ? ' · showing first 20; search to narrow results' : ''}`)}</span>
        </div>
        <label>Schedule <select value={filterSchedule} onChange={e => changeFilter('schedule', e.target.value)}><option value="">All schedules</option>{schedules.map(s => <option value={s.id} key={s.id}>{s.code} — {s.name}</option>)}</select></label>
        <label>Active on <input type="date" value={activeOn} onChange={e => changeFilter('date', e.target.value)}/></label>
      </div>
      {error && !editor && <div className="locations-error" role="alert"><AlertCircle size={17}/>{error}</div>}
      {loading ? <p className="locations-loading">Loading assignments…</p> : rows.length === 0 ? <EmptyState title="No employee schedule assignments" description="Assignments will appear here once created."/> :
        <div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>SCHEDULE</th><th>EFFECTIVE FROM</th><th>EFFECTIVE TO</th><th>ACTIONS</th></tr></thead><tbody>
          {rows.map(row => <tr key={row.id}><td>{employeeNames.get(row.employee_id) ?? `Employee #${row.employee_id}`}</td><td>{scheduleNames.get(row.schedule_id) ?? `Schedule #${row.schedule_id}`}</td><td>{row.effective_from}</td><td>{row.effective_to ?? 'Open-ended'}</td><td><div className="locations-actions"><button type="button" onClick={() => startEdit(row)}>Edit</button><button type="button" onClick={() => setConfirmDelete(row)}>Delete</button></div></td></tr>)}
        </tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" onClick={() => setPage(p => p - 1)} disabled={loading || page === 1} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" onClick={() => setPage(p => p + 1)} disabled={loading || page * PAGE_SIZE >= total} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    </section>
    {bulkOpen && <BulkAssignmentPanel session={session} onUnauthorized={onUnauthorized} onClose={()=>setBulkOpen(false)} onApplied={()=>{setBulkOpen(false);setNotice("Bulk schedule assignments saved.");refresh();}}/>}
    {editor && <div className="locations-backdrop"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="assign-editor-title"><h2 id="assign-editor-title">{editor.mode === 'create' ? 'Add assignment' : 'Edit assignment'}</h2><p>Effective dates determine when this schedule applies.</p>
      <form onSubmit={save}>
        <label>Employee <select required value={form.employee_id || ''} onChange={e => setForm(current => ({...current, employee_id: Number(e.target.value)}))}><option value="">Choose employee</option>{employees.map(e => <option key={e.id} value={e.id}>{e.emp_code} — {e.name}</option>)}{editor.mode === 'edit' && !employeeNames.has(form.employee_id) && <option value={form.employee_id}>Employee #{form.employee_id}</option>}</select></label>
        <label>Schedule <select required value={form.schedule_id || ''} onChange={e => setForm(current => ({...current, schedule_id: Number(e.target.value)}))}><option value="">Choose schedule</option>{schedules.map(s => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}{editor.mode === 'edit' && !scheduleNames.has(form.schedule_id) && <option value={form.schedule_id}>Schedule #{form.schedule_id}</option>}</select></label>
        <label>Effective from <input type="date" required value={form.effective_from} onChange={e => setForm(current => ({...current, effective_from: e.target.value}))}/></label>
        <label>Effective to (optional) <input type="date" min={form.effective_from || undefined} value={form.effective_to ?? ''} onChange={e => setForm(current => ({...current, effective_to: e.target.value || null}))}/></label>
        {error && <div className="locations-error" role="alert">{error}</div>}
        <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={busy} onClick={() => {setEditor(null);setError('');}}>Cancel</Button><Button variant="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save assignment'}</Button></div>
      </form>
    </section></div>}
    {confirmDelete && <div className="locations-backdrop"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="assign-delete-title"><h2 id="assign-delete-title">Delete assignment?</h2><p>Remove this employee's schedule assignment? This does not delete the employee or schedule.</p><div className="locations-dialog-actions"><Button variant="filter" onClick={() => setConfirmDelete(null)} disabled={busy}>Cancel</Button><Button variant="primary" onClick={remove} disabled={busy}>{busy ? 'Deleting…' : 'Delete assignment'}</Button></div></section></div>}
  </div>;
}
