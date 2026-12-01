import './EmployeesPageHeader.css';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { levelsApi, type OrganizationLevel } from '../levels/levels';
import { positionsApi, type Position } from '../positions/positions';
import { employeesApi, type Employee, type EmployeeCreate, type EmployeeStatus, type EmployeeFilters } from './employees';

type Editor = { mode: 'create' } | { mode: 'edit'; employee: Employee };
type Form = { emp_code: string; name: string; level_id: string; position_id: string;
  join_date: string; resign_date: string; status: EmployeeStatus };
const BLANK: Form = { emp_code: '', name: '', level_id: '', position_id: '',
  join_date: '', resign_date: '', status: 'active' };
const PAGE_SIZE = 20;
function errorMessage(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied (403). Employee permission or legacy location scope is insufficient.';
    if (reason.status === 409) return 'Conflict (409): employee code already exists or employee is referenced by another record.';
    if (reason.status === 404) return 'Employee not found or outside the permitted scope.';
    if (reason.status === 400) return 'Invalid employee data. Check the fields and required relationships.';
    return reason.message;
  }
  return 'Could not complete the employee request.';
}
function idOrNull(value: string): number | null { return value ? Number(value) : null; }
function isoDate(value: string): boolean { return !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))); }
function dateOrEmpty(value: string | null): string { return value ?? ''; }

export function EmployeesPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [records, setRecords] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<Form>({ ...BLANK });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Employee | null>(null);
  const [levels, setLevels] = useState<OrganizationLevel[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [lookupError, setLookupError] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const refresh = useCallback(() => setReloadKey(v => v + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const filters: EmployeeFilters = {
      level_id: levelFilter ? Number(levelFilter) : undefined,
      position_id: positionFilter ? Number(positionFilter) : undefined,
      status: statusFilter ? statusFilter as EmployeeStatus : undefined,
    };
    employeesApi.list(session, page, filters, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setRecords(result.data); setTotal(result.meta.total);
      if (page > 1 && (page - 1) * PAGE_SIZE >= result.meta.total) setPage(p => Math.max(1, p - 1));
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(errorMessage(reason)); setRecords([]); setTotal(0);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, onUnauthorized, page, levelFilter, positionFilter, statusFilter, reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    // A failed lookup must not prevent the employee list from loading.
    Promise.allSettled([
      levelsApi.listAll(session, controller.signal),
      (async () => {
        const output: Position[] = [];
        for (let p = 1; p <= 100; p++) {
          const result = await positionsApi.list(session, p, 20, controller.signal);
          output.push(...result.data);
          if (p * result.meta.limit >= result.meta.total) return output;
          if (!result.data.length) break;
        }
        throw new Error('Position lookup exceeded pagination limit.');
      })(),
    ]).then(results => {
      if (controller.signal.aborted) return;
      if (results.some(r => r.status === 'rejected' && r.reason instanceof ApiError && r.reason.status === 401)) {
        onUnauthorized(); return;
      }
      if (results[0].status === 'fulfilled') setLevels(results[0].value);
      if (results[1].status === 'fulfilled') setPositions(results[1].value);
      if (results.some(r => r.status === 'rejected')) setLookupError('Some reference lists could not be loaded. Check levels.read and positions.read.');
      else setLookupError('');
    });
    return () => controller.abort();
  }, [session, onUnauthorized]);

  function openCreate() { setNotice(''); setError(''); setForm({ ...BLANK }); setEditor({ mode: 'create' }); }
  function openEdit(employee: Employee) {
    setNotice(''); setError('');
    setForm({ emp_code: employee.emp_code, name: employee.name, level_id: String(employee.level_id ?? ''),
      position_id: String(employee.position_id ?? ''),
      join_date: dateOrEmpty(employee.join_date), resign_date: dateOrEmpty(employee.resign_date), status: employee.status });
    setEditor({ mode: 'edit', employee });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const name = form.name.trim(); const code = form.emp_code.trim();
    if (!name || name.length > 100 || (editor.mode === 'create' && (!code || code.length > 20)) ||
        !isoDate(form.join_date) || !isoDate(form.resign_date) ||
        (form.join_date && form.resign_date && form.resign_date < form.join_date)) {
      setError('Code must be 1–20 characters, name 1–100 characters, and dates must be valid (resign date cannot precede join date).'); return;
    }
    const base = { name, level_id: idOrNull(form.level_id), position_id: idOrNull(form.position_id),
      join_date: form.join_date || null, status: form.status };
    setSaving(true); setError(''); setNotice('');
    try {
      if (editor.mode === 'create') {
        const payload: EmployeeCreate = { ...base, emp_code: code };
        await employeesApi.create(session, payload);
      } else {
        await employeesApi.update(session, editor.employee.id, { ...base, resign_date: form.resign_date || null });
      }
      setEditor(null); setNotice('Employee saved successfully.');
      if (editor.mode === 'create') setPage(1);
      refresh();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(errorMessage(reason));
    } finally { setSaving(false); }
  }
  async function remove() {
    if (!confirmDelete || deleting) return;
    setDeleting(true); setNotice(''); setError('');
    try {
      await employeesApi.remove(session, confirmDelete.id);
      setConfirmDelete(null); setNotice('Employee deleted successfully.'); refresh();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(errorMessage(reason)); setConfirmDelete(null);
    } finally { setDeleting(false); }
  }
  const levelNames = new Map(levels.map(x => [x.id, x.name]));
  const positionNames = new Map(positions.map(x => [x.id, x.name]));
  return <div className="locations-management employees-page">
    <div className="title-row"><div><div className="page-kicker">ORGANIZATION / MASTER DATA</div><h1>Employees</h1><p>Manage employee profiles, organizational assignments, and attendance access.</p></div>
      <div className="title-actions"><Button variant="filter" disabled={loading} onClick={refresh}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={openCreate}><Plus size={16}/> Add employee</Button></div></div>

    {lookupError && <div className="locations-error" role="alert"><AlertCircle size={17}/>{lookupError}</div>}
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {error && !editor && <div className="locations-error" role="alert"><AlertCircle size={17}/>{error}</div>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Employee directory</h3><p>Server pagination · {total} records</p></div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <select aria-label="Filter organization level" value={levelFilter} onChange={e => { setLevelFilter(e.target.value); setPage(1); }}><option value="">All organization levels</option>{levels.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select aria-label="Filter position" value={positionFilter} onChange={e => { setPositionFilter(e.target.value); setPage(1); }}><option value="">All positions</option>{positions.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select aria-label="Filter employee status" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="suspend">Suspended</option><option value="resign">Resigned</option></select>
      </div></div>
      {loading ? <p className="locations-loading" role="status">Loading employees…</p> : records.length === 0 ? <EmptyState title="No employees to display" description="No records match this filter or are available in your authorized scope."/> :
      <div className="table-scroll"><table><thead><tr><th>CODE</th><th>EMPLOYEE</th><th>ORGANIZATION LEVEL</th><th>POSITION</th><th>JOIN DATE</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
        {records.map(x => <tr key={x.id}><td><b>{x.emp_code}</b></td><td>{x.name}</td>
          <td>{x.level_id ? levelNames.get(x.level_id) ?? `Level #${x.level_id}` : '—'}</td>
          <td>{x.position_id ? positionNames.get(x.position_id) ?? `Position #${x.position_id}` : '—'}</td>
          <td>{x.join_date || '—'}</td><td>{x.status}</td><td><div className="locations-actions"><button type="button" onClick={() => openEdit(x)}>Edit</button><button type="button" onClick={() => { setError(''); setNotice(''); setConfirmDelete(x); }}>Delete</button></div></td></tr>)}
      </tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" disabled={loading || page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={loading || page * PAGE_SIZE >= total} onClick={() => setPage(p => p + 1)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    </section>
    {editor && <div className="locations-backdrop" role="presentation"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="employee-form-title"><h2 id="employee-form-title">{editor.mode === 'create' ? 'Add employee' : 'Edit employee'}</h2><p>Employee code cannot be changed after creation.</p>
      <form onSubmit={save}><label htmlFor="emp-code">Employee code</label><input id="emp-code" maxLength={20} required disabled={saving || editor.mode === 'edit'} value={form.emp_code} onChange={e => setForm(f => ({ ...f, emp_code: e.target.value }))}/>
        <label htmlFor="emp-name">Name</label><input id="emp-name" maxLength={100} required disabled={saving} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}/>
        <label htmlFor="emp-level">Organization level</label><select id="emp-level" disabled={saving || !levels.length} value={form.level_id} onChange={e => setForm(f => ({ ...f, level_id: e.target.value }))}><option value="">Not assigned</option>{levels.map(x => <option key={x.id} value={x.id}>{x.name} ({x.code})</option>)}</select>
        <label htmlFor="emp-position">Position</label><select id="emp-position" disabled={saving || !positions.length} value={form.position_id} onChange={e => setForm(f => ({ ...f, position_id: e.target.value }))}><option value="">Not assigned</option>{positions.map(x => <option key={x.id} value={x.id}>{x.name} ({x.code})</option>)}</select>
        <label htmlFor="emp-join-date">Join date</label><input id="emp-join-date" type="date" disabled={saving} value={form.join_date} onChange={e => setForm(f => ({ ...f, join_date: e.target.value }))}/>
        {editor.mode === 'edit' && <><label htmlFor="emp-resign-date">Resign date</label><input id="emp-resign-date" type="date" disabled={saving} value={form.resign_date} onChange={e => setForm(f => ({ ...f, resign_date: e.target.value }))}/></>}
        <label htmlFor="emp-status">Employment status</label><select id="emp-status" disabled={saving} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as EmployeeStatus }))}><option value="active">Active</option><option value="suspend">Suspended</option><option value="resign">Resigned</option></select>
        {error && <p className="locations-form-error" role="alert">{error}</p>}
        <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={saving} onClick={() => { setEditor(null); setError(''); }}>Cancel</Button><Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving…' : 'Save employee'}</Button></div>
      </form></section></div>}
    {confirmDelete && <div className="locations-backdrop" role="presentation"><section className="locations-dialog" role="alertdialog" aria-modal="true" aria-labelledby="employee-delete-title" aria-describedby="employee-delete-desc"><h2 id="employee-delete-title">Delete employee?</h2><p id="employee-delete-desc">Delete {confirmDelete.name} ({confirmDelete.emp_code})? This can fail if attendance or other records reference this employee.</p>
      <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={deleting} onClick={() => setConfirmDelete(null)}>Cancel</Button><Button type="button" variant="primary" disabled={deleting} onClick={remove}>{deleting ? 'Deleting…' : 'Confirm delete'}</Button></div></section></div>}
  </div>;
}
