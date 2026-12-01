import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { levelsApi, type OrganizationLevel } from '../levels/levels';
import { worktimesApi, type Worktime, type WorktimePayload } from './worktimes';

const PAGE_SIZE = 20;
type Editor = {mode: 'create'} | {mode: 'edit'; row: Worktime};
type Form = Omit<WorktimePayload, 'begin_time' | 'end_time' | 'begin_lunch' | 'end_lunch' | 'break_minutes'> & {
  begin_time: string; end_time: string; begin_lunch: string; end_lunch: string; break_minutes: string;
};
const blank: Form = { code: '', name: '', level_id: null, begin_time: '08:00', end_time: '17:00',
  begin_lunch: '', end_lunch: '', is_overnight: false, is_holiday: false, color: null, break_minutes: '0' };
const clockPattern = /^([01]\d|2[0-3]):[0-5]\d$/;
function hhmm(time: string | null): string { return time ? time.slice(0, 5) : ''; }
function hhmmss(value: string): string { return value + ':00'; }
function getError(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied (403). Worktimes permission is required.';
    if (reason.status === 409) return 'Conflict (409): duplicate code or worktime is referenced by other records.';
    if (reason.status === 404) return 'Worktime not found. Refresh the list.';
    if (reason.status === 400) return 'Invalid worktime data. Check the working hours and break settings.';
    return reason.message;
  }
  return 'Could not complete the worktimes request.';
}
export function WorktimesPage({ session, onUnauthorized }: {session: AuthSession; onUnauthorized: () => void}) {
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [rows, setRows] = useState<Worktime[]>([]);
  const [levels, setLevels] = useState<OrganizationLevel[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [levelsError, setLevelsError] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<Form>({ ...blank });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Worktime | null>(null);
  const refresh = useCallback(() => setReload(v => v + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    worktimesApi.list(session, page, PAGE_SIZE, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setRows(result.data); setTotal(result.meta.total);
      if (page > 1 && result.meta.total <= (page - 1) * PAGE_SIZE) setPage(Math.max(1, page - 1));
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setRows([]); setTotal(0); setError(getError(reason));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, onUnauthorized, page, reload]);

  useEffect(() => {
    const controller = new AbortController();
    levelsApi.listAll(session, controller.signal).then(result => {
      if (!controller.signal.aborted) { setLevels(result); setLevelsError(''); }
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setLevelsError(reason instanceof ApiError && reason.status === 403 ? 'Organization Level choices require levels.read.' : 'Unable to load organization levels.');
    });
    return () => controller.abort();
  }, [session, onUnauthorized]);

  function startCreate() { setForm({ ...blank }); setEditor({mode: 'create'}); setError(''); setNotice(''); }
  function startEdit(row: Worktime) {
    setForm({ code: row.code, name: row.name, level_id: row.level_id,
      begin_time: hhmm(row.begin_time), end_time: hhmm(row.end_time),
      begin_lunch: hhmm(row.begin_lunch), end_lunch: hhmm(row.end_lunch),
      is_overnight: row.is_overnight, is_holiday: row.is_holiday,
      color: row.color, break_minutes: String(row.break_minutes) });
    setEditor({mode: 'edit', row}); setError(''); setNotice('');
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || busy) return;
    const code = form.code.trim(); const name = form.name.trim();
    const start = form.begin_time.trim(); const end = form.end_time.trim();
    const lunchStart = form.begin_lunch.trim(); const lunchEnd = form.end_lunch.trim();
    const breakMinutes = Number(form.break_minutes);
    if (!code || code.length > 15 || !name || name.length > 60 ||
      !clockPattern.test(start) || !clockPattern.test(end) ||
      (!!lunchStart !== !!lunchEnd) ||
      (lunchStart !== '' && !clockPattern.test(lunchStart)) ||
      (lunchEnd !== '' && !clockPattern.test(lunchEnd)) ||
      !/^\d+$/.test(form.break_minutes) || !Number.isSafeInteger(breakMinutes) || breakMinutes > 2147483647 ||
      (form.color !== null && form.color.trim().length > 20)) {
      setError('Check code (1–15), name (1–60), time HH:MM, paired lunch times, and nonnegative whole break minutes.');
      return;
    }
    const payload: WorktimePayload = {
      code, name, level_id: form.level_id,
      begin_time: hhmmss(start), end_time: hhmmss(end),
      begin_lunch: lunchStart ? hhmmss(lunchStart) : null,
      end_lunch: lunchEnd ? hhmmss(lunchEnd) : null,
      is_overnight: form.is_overnight, is_holiday: form.is_holiday,
      color: form.color?.trim() || null, break_minutes: breakMinutes,
    };
    setBusy(true); setError(''); setNotice('');
    try {
      if (editor.mode === 'create') await worktimesApi.create(session, payload);
      else await worktimesApi.update(session, editor.row.id, payload);
      setEditor(null); setNotice('Worktime saved successfully.');
      if (editor.mode === 'create') setPage(1);
      refresh();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(getError(reason));
    } finally { setBusy(false); }
  }
  async function remove() {
    if (!confirmDelete || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await worktimesApi.remove(session, confirmDelete.id);
      setConfirmDelete(null); setNotice('Worktime deleted successfully.'); refresh();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setConfirmDelete(null); setError(getError(reason));
    } finally { setBusy(false); }
  }
  const levelNames = new Map(levels.map(level => [level.id, level.name]));
  return <div className="locations-management">
    <div className="title-row"><div><div className="page-kicker">SCHEDULING / MASTER DATA</div><h1>Worktimes</h1><p>Manage working hours and break rules.</p></div>
      <div className="title-actions"><Button variant="filter" onClick={refresh} disabled={loading}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={startCreate}><Plus size={16}/> Add worktime</Button></div></div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {error && !editor && <div className="locations-error" role="alert"><AlertCircle size={17}/>{error}</div>}
    {levelsError && <div className="locations-error" role="status"><AlertCircle size={17}/>{levelsError}</div>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Worktime directory</h3><p>Server pagination · {total} records</p></div></div>
      {loading ? <p className="locations-loading" role="status">Loading worktimes…</p> : rows.length === 0 ? <EmptyState title="No worktimes to display" description="Add a worktime using an authorized account."/> :
      <div className="table-scroll"><table><thead><tr><th>CODE</th><th>NAME</th><th>ORGANIZATION</th><th>START</th><th>END</th><th>OVERNIGHT</th><th>HOLIDAY</th><th>BREAK</th><th>ACTIONS</th></tr></thead><tbody>
        {rows.map(row => <tr key={row.id}><td><b>{row.code}</b></td><td>{row.name}</td><td>{row.level_id === null ? 'All levels' : levelNames.get(row.level_id) || `Level #${row.level_id}`}</td><td>{hhmm(row.begin_time)}</td><td>{hhmm(row.end_time)}</td><td>{row.is_overnight ? 'Yes' : 'No'}</td><td>{row.is_holiday ? 'Yes' : 'No'}</td><td>{row.break_minutes} min</td>
          <td><div className="locations-actions"><button type="button" onClick={() => startEdit(row)}>Edit</button><button type="button" onClick={() => {setError(''); setNotice(''); setConfirmDelete(row);}}>Delete</button></div></td></tr>)}
      </tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" disabled={loading || page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={loading || page * PAGE_SIZE >= total} onClick={() => setPage(p => p + 1)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    </section>
    {editor && <div className="locations-backdrop"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="wt-editor"><h2 id="wt-editor">{editor.mode === 'create' ? 'Add worktime' : 'Edit worktime'}</h2><p>Define the workday hours and break settings.</p>
      <form onSubmit={save}>
        <label htmlFor="wt-code">Code</label><input id="wt-code" required maxLength={15} disabled={busy} value={form.code} onChange={e => setForm(f => ({...f, code: e.target.value}))}/>
        <label htmlFor="wt-name">Name</label><input id="wt-name" required maxLength={60} disabled={busy} value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))}/>
        <label htmlFor="wt-level">Organization level (optional)</label><select id="wt-level" disabled={busy || !!levelsError} value={form.level_id ?? ''} onChange={e => setForm(f => ({...f, level_id: e.target.value ? Number(e.target.value) : null}))}><option value="">All levels</option>{levels.map(l => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}</select>
        <label htmlFor="wt-start">Start time</label><input id="wt-start" type="time" step="60" required disabled={busy} value={form.begin_time} onChange={e => setForm(f => ({...f, begin_time: e.target.value}))}/>
        <label htmlFor="wt-end">End time</label><input id="wt-end" type="time" step="60" required disabled={busy} value={form.end_time} onChange={e => setForm(f => ({...f, end_time: e.target.value}))}/>
        <label htmlFor="wt-lunch-start">Lunch start (optional)</label><input id="wt-lunch-start" type="time" step="60" disabled={busy} value={form.begin_lunch} onChange={e => setForm(f => ({...f, begin_lunch: e.target.value}))}/>
        <label htmlFor="wt-lunch-end">Lunch end (optional)</label><input id="wt-lunch-end" type="time" step="60" disabled={busy} value={form.end_lunch} onChange={e => setForm(f => ({...f, end_lunch: e.target.value}))}/>
        <label htmlFor="wt-break">Break minutes</label><input id="wt-break" type="number" min="0" step="1" required disabled={busy} value={form.break_minutes} onChange={e => setForm(f => ({...f, break_minutes: e.target.value}))}/>
        <label className="locations-checkbox"><input type="checkbox" disabled={busy} checked={form.is_overnight} onChange={e => setForm(f => ({...f, is_overnight: e.target.checked}))}/> Overnight shift</label>
        <label className="locations-checkbox"><input type="checkbox" disabled={busy} checked={form.is_holiday} onChange={e => setForm(f => ({...f, is_holiday: e.target.checked}))}/> Holiday worktime</label>
        <label htmlFor="wt-color-preset">Color label (optional)</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <select
            id="wt-color-preset"
            style={{ flex: '1 1 160px', minWidth: 150 }}
            disabled={busy}
            value={form.color === null ? '' : [ '#3B82F6', '#22C55E', '#F59E0B', '#EF4444', '#8B5CF6', '#64748B' ].includes(form.color.toUpperCase()) ? form.color.toUpperCase() : 'custom'}
            onChange={e => setForm(f => ({ ...f, color: e.target.value === '' ? null : e.target.value === 'custom' ? '#64748B' : e.target.value }))}
          >
            <option value="">No color</option>
            <option value="#3B82F6">Blue</option>
            <option value="#22C55E">Green</option>
            <option value="#F59E0B">Amber</option>
            <option value="#EF4444">Red</option>
            <option value="#8B5CF6">Purple</option>
            <option value="#64748B">Slate</option>
            <option value="custom">Custom color</option>
          </select>
          <input
            type="color"
            aria-label="Pick custom worktime color"
            title="Choose a color"
            disabled={busy}
            value={form.color && /^#[0-9a-fA-F]{6}$/.test(form.color) ? form.color : '#64748B'}
            onChange={e => setForm(f => ({ ...f, color: e.target.value.toUpperCase() }))}
            style={{ width: 48, height: 40, padding: 3, cursor: busy ? 'not-allowed' : 'pointer', flex: '0 0 auto' }}
          />
          {form.color && /^#[0-9a-fA-F]{6}$/.test(form.color) && (
            <span aria-label="Selected color preview" style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: form.color, border: '1px solid #aaa', flex: '0 0 auto' }} />
          )}
        </div>
        {error && <p className="locations-form-error" role="alert">{error}</p>}
        <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={busy} onClick={() => {setEditor(null); setError('');}}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save worktime'}</Button></div>
      </form></section></div>}
    {confirmDelete && <div className="locations-backdrop"><section className="locations-dialog" role="alertdialog" aria-modal="true" aria-labelledby="wt-delete"><h2 id="wt-delete">Delete worktime?</h2><p>Delete {confirmDelete.name} ({confirmDelete.code})? Worktimes referenced by schedules or attendance cannot be deleted.</p>
      <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={busy} onClick={() => setConfirmDelete(null)}>Cancel</Button><Button type="button" variant="primary" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Confirm delete'}</Button></div></section></div>}
  </div>;
}
