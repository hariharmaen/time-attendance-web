import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, BriefcaseBusiness, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { positionsApi, type Position, type PositionPayload } from './positions';

type Editor = { mode: 'create' } | { mode: 'edit'; position: Position };
type PositionForm = { code: string; name: string; meal_allowance: string; transport_allowance: string; is_active: boolean };
const PAGE_SIZE = 20;
const BLANK: PositionForm = { code: '', name: '', meal_allowance: '0.00', transport_allowance: '0.00', is_active: true };
const MAX_ALLOWANCE = 9999999999.99;
const MONEY_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

function parseMoney(input: string): number | null {
  const value = input.trim();
  if (!MONEY_PATTERN.test(value)) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_ALLOWANCE) return null;
  return amount;
}
function money(value: number): string { return value.toFixed(2); }
function message(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied (403). Positions permission is required for this operation.';
    if (reason.status === 409) return 'Conflict (409): code already exists or this position is referenced by employees.';
    if (reason.status === 404) return 'Position not found. Refresh the directory.';
    if (reason.status === 400) return 'Invalid position data. Check code, name, and allowance amounts.';
    return reason.message;
  }
  return 'Could not complete the positions request.';
}

export function PositionsPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [items, setItems] = useState<Position[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<PositionForm>({ ...BLANK });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Position | null>(null);
  const refresh = useCallback(() => setReloadKey(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    positionsApi.list(session, page, PAGE_SIZE, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setItems(result.data); setTotal(result.meta.total);
      if (page > 1 && result.meta.total <= (page - 1) * PAGE_SIZE) setPage(Math.max(1, page - 1));
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(message(reason)); setItems([]); setTotal(0);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, onUnauthorized, page, reloadKey]);

  function openCreate() { setError(''); setNotice(''); setForm({ ...BLANK }); setEditor({ mode: 'create' }); }
  function openEdit(position: Position) {
    setError(''); setNotice('');
    setForm({ code: position.code, name: position.name, meal_allowance: money(position.meal_allowance),
      transport_allowance: money(position.transport_allowance), is_active: position.is_active });
    setEditor({ mode: 'edit', position });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const code = form.code.trim(); const name = form.name.trim();
    const meal = parseMoney(form.meal_allowance);
    const transport = parseMoney(form.transport_allowance);
    if (!code || code.length > 15 || !name || name.length > 60 || meal === null || transport === null) {
      setError('Code must be 1–15 characters; name 1–60; allowances must be 0–9999999999.99 with up to two decimal places (no scientific notation).');
      return;
    }
    const payload: PositionPayload = { code, name, meal_allowance: meal, transport_allowance: transport, is_active: form.is_active };
    setError(''); setNotice(''); setSaving(true);
    try {
      if (editor.mode === 'create') await positionsApi.create(session, payload);
      else await positionsApi.update(session, editor.position.id, payload);
      setEditor(null); setNotice('Position saved successfully.');
      if (editor.mode === 'create') setPage(1);
      refresh();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(message(reason));
    } finally { setSaving(false); }
  }
  async function remove() {
    if (!confirmDelete || deleting) return;
    setDeleting(true); setNotice(''); setError('');
    try {
      await positionsApi.remove(session, confirmDelete.id);
      setConfirmDelete(null); setNotice('Position deleted successfully.'); refresh();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(message(reason)); setConfirmDelete(null);
    } finally { setDeleting(false); }
  }

  return <div className="locations-management">
    <div className="title-row"><div><div className="page-kicker">ORGANIZATION / MASTER DATA</div><h1>Positions</h1><p>Manage employee positions and allowances.</p></div>
      <div className="title-actions"><Button variant="filter" onClick={refresh} disabled={loading}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={openCreate}><Plus size={16}/> Add position</Button></div></div>
    <div className="locations-guidance"><BriefcaseBusiness size={17}/> Positions represent job titles, separate from the organization hierarchy (Levels) and device locations.</div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {error && !editor && <div className="locations-error" role="alert"><AlertCircle size={17}/>{error}</div>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Position directory</h3><p>Server pagination · {total} records</p></div></div>
      {loading ? <p className="locations-loading" role="status">Loading positions…</p> : items.length === 0 ? <EmptyState title="No positions to display" description="Refresh or add a position using an authorized account."/> :
        <div className="table-scroll"><table><thead><tr><th>CODE</th><th>POSITION</th><th>MEAL ALLOWANCE</th><th>TRANSPORT ALLOWANCE</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
          {items.map(position => <tr key={position.id}><td><b>{position.code}</b></td><td>{position.name}</td><td>{money(position.meal_allowance)}</td><td>{money(position.transport_allowance)}</td>
            <td><span className={position.is_active ? 'locations-active' : 'locations-inactive'}>{position.is_active ? 'Active' : 'Inactive'}</span></td>
            <td><div className="locations-actions"><button type="button" onClick={() => openEdit(position)}>Edit</button><button type="button" onClick={() => { setError(''); setNotice(''); setConfirmDelete(position); }}>Delete</button></div></td></tr>)}
        </tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" disabled={loading || page === 1} onClick={() => setPage(value => value - 1)} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={loading || page * PAGE_SIZE >= total} onClick={() => setPage(value => value + 1)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    </section>
    {editor && <div className="locations-backdrop" role="presentation"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="position-form-title"><h2 id="position-form-title">{editor.mode === 'create' ? 'Add position' : 'Edit position'}</h2><p>Enter a unique code, job title, and allowances.</p>
      <form onSubmit={save}><label htmlFor="pos-code">Code</label><input id="pos-code" value={form.code} maxLength={15} required disabled={saving} onChange={event => setForm(value => ({ ...value, code: event.target.value }))}/>
        <label htmlFor="pos-name">Name</label><input id="pos-name" value={form.name} maxLength={60} required disabled={saving} onChange={event => setForm(value => ({ ...value, name: event.target.value }))}/>
        <label htmlFor="pos-meal">Meal allowance</label><input id="pos-meal" type="text" inputMode="decimal" value={form.meal_allowance} required disabled={saving} onChange={event => setForm(value => ({ ...value, meal_allowance: event.target.value }))}/>
        <label htmlFor="pos-transport">Transport allowance</label><input id="pos-transport" type="text" inputMode="decimal" value={form.transport_allowance} required disabled={saving} onChange={event => setForm(value => ({ ...value, transport_allowance: event.target.value }))}/>
        <label className="locations-checkbox"><input type="checkbox" checked={form.is_active} disabled={saving} onChange={event => setForm(value => ({ ...value, is_active: event.target.checked }))}/> Active</label>
        {error && <p className="locations-form-error" role="alert">{error}</p>}
        <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={saving} onClick={() => { setEditor(null); setError(''); }}>Cancel</Button><Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving…' : 'Save position'}</Button></div></form></section></div>}
    {confirmDelete && <div className="locations-backdrop" role="presentation"><section className="locations-dialog" role="alertdialog" aria-modal="true" aria-labelledby="position-delete-title" aria-describedby="position-delete-desc"><h2 id="position-delete-title">Delete position?</h2><p id="position-delete-desc">Delete {confirmDelete.name} ({confirmDelete.code})? Positions referenced by employees cannot be deleted.</p>
      <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={deleting} onClick={() => setConfirmDelete(null)}>Cancel</Button><Button type="button" variant="primary" disabled={deleting} onClick={remove}>{deleting ? 'Deleting…' : 'Confirm delete'}</Button></div></section></div>}
  </div>;
}
