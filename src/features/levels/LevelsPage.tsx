import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Building2, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { levelsApi, levelsManagementApi, type OrganizationLevel, type LevelPayload } from './levels';

type Editor = { mode: 'create' } | { mode: 'edit'; level: OrganizationLevel };
const PAGE_SIZE = 20;
const emptyForm: LevelPayload = { code: '', name: '', level_no: 1, parent_id: null };

function message(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied (403). A role with organization-level write permission is required.';
    if (reason.status === 409) return 'Conflict (409): duplicate code, referenced level, or invalid hierarchy.';
    if (reason.status === 404) return 'Organization level or parent was not found.';
    if (reason.status === 400) return 'Invalid level data. Check code, name, parent, and level number.';
    return reason.message;
  }
  return 'Could not complete the organization level request.';
}

export function LevelsPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [items, setItems] = useState<OrganizationLevel[]>([]);
  const [allLevels, setAllLevels] = useState<OrganizationLevel[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<LevelPayload>({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<OrganizationLevel | null>(null);
  const refresh = useCallback(() => setReloadKey(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    Promise.all([
      levelsManagementApi.list(session, page, PAGE_SIZE, controller.signal),
      levelsApi.listAll(session, controller.signal),
    ]).then(([result, all]) => {
      if (controller.signal.aborted) return;
      setItems(result.data); setAllLevels(all); setTotal(result.meta.total);
      if (page > 1 && result.meta.total <= (page - 1) * PAGE_SIZE) setPage(Math.max(1, page - 1));
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(message(reason)); setItems([]); setTotal(0);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, onUnauthorized, page, reloadKey]);

  function openCreate() {
    setError(''); setNotice(''); setForm({ ...emptyForm }); setEditor({ mode: 'create' });
  }
  function openEdit(level: OrganizationLevel) {
    setError(''); setNotice('');
    setForm({ code: level.code, name: level.name, parent_id: level.parent_id, level_no: level.level_no });
    setEditor({ mode: 'edit', level });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const payload: LevelPayload = { ...form, code: form.code.trim(), name: form.name.trim() };
    if (!payload.code || payload.code.length > 15 || !payload.name || payload.name.length > 40 || !Number.isSafeInteger(payload.level_no) || payload.level_no < 1 || payload.level_no > 2147483647) {
      setError('Code must be 1–15 characters, name 1–40 characters, and level number a positive integer.');
      return;
    }
    if (editor.mode === 'edit' && payload.parent_id === editor.level.id) {
      setError('A level cannot be its own parent.'); return;
    }
    setError(''); setNotice(''); setSaving(true);
    try {
      if (editor.mode === 'create') await levelsManagementApi.create(session, payload);
      else await levelsManagementApi.update(session, editor.level.id, payload);
      setEditor(null); setNotice('Organization level saved successfully.');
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
      await levelsManagementApi.remove(session, confirmDelete.id);
      setConfirmDelete(null); setNotice('Organization level deleted successfully.'); refresh();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(message(reason)); setConfirmDelete(null);
    } finally { setDeleting(false); }
  }
  const names = new Map(allLevels.map(level => [level.id, `${level.name} (${level.code})`]));
  return <div className="locations-management">
    <div className="title-row"><div><div className="page-kicker">ORGANIZATION / MASTER DATA</div><h1>Organization Levels</h1><p>Manage the employee organization hierarchy.</p></div>
      <div className="title-actions"><Button variant="filter" onClick={refresh} disabled={loading}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={openCreate}><Plus size={16}/> Add level</Button></div></div>
    <div className="locations-guidance"><Building2 size={17}/> Levels define employee organization. Device installation locations are managed separately under Device Locations.</div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {error && !editor && <div className="locations-error" role="alert"><AlertCircle size={17}/>{error}</div>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Organization directory</h3><p>Server pagination · {total} records</p></div></div>
      {loading ? <p className="locations-loading" role="status">Loading levels…</p> : items.length === 0 ? <EmptyState title="No organization levels to display" description="Add a level using an account with write permission."/> :
      <div className="table-scroll"><table><thead><tr><th>CODE</th><th>LEVEL NAME</th><th>PARENT</th><th>LEVEL NO.</th><th>ACTIONS</th></tr></thead><tbody>
        {items.map(level => <tr key={level.id}><td><b>{level.code}</b></td><td>{level.name}</td><td>{level.parent_id === null ? 'Top level' : names.get(level.parent_id) || `Level #${level.parent_id}`}</td><td>{level.level_no}</td>
          <td><div className="locations-actions"><button type="button" onClick={() => openEdit(level)}>Edit</button><button type="button" onClick={() => { setError(''); setNotice(''); setConfirmDelete(level); }}>Delete</button></div></td></tr>)}
      </tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" disabled={loading || page === 1} onClick={() => setPage(value => value - 1)} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={loading || page * PAGE_SIZE >= total} onClick={() => setPage(value => value + 1)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    </section>
    {editor && <div className="locations-backdrop"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="level-form-title"><h2 id="level-form-title">{editor.mode === 'create' ? 'Add organization level' : 'Edit organization level'}</h2><p>Complete the organization hierarchy fields.</p>
      <form onSubmit={save}><label htmlFor="level-code">Code</label><input id="level-code" required maxLength={15} disabled={saving} value={form.code} onChange={e => setForm(v => ({ ...v, code: e.target.value }))}/>
      <label htmlFor="level-name">Name</label><input id="level-name" required maxLength={40} disabled={saving} value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))}/>
      <label htmlFor="level-parent">Parent organization</label><select id="level-parent" disabled={saving} value={form.parent_id ?? ''} onChange={e => setForm(v => ({ ...v, parent_id: e.target.value ? Number(e.target.value) : null }))}>
        <option value="">No parent (top level)</option>{allLevels.filter(level => editor.mode === 'create' || level.id !== editor.level.id).map(level => <option key={level.id} value={level.id}>{level.name} ({level.code})</option>)}
      </select>
      <label htmlFor="level-number">Level number</label><input id="level-number" type="number" min="1" max="2147483647" step="1" required disabled={saving} value={form.level_no} onChange={e => setForm(v => ({ ...v, level_no: Number(e.target.value) }))}/>
      {error && <p className="locations-form-error" role="alert">{error}</p>}
      <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={saving} onClick={() => { setEditor(null); setError(''); }}>Cancel</Button><Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving…' : 'Save level'}</Button></div></form>
    </section></div>}
    {confirmDelete && <div className="locations-backdrop"><section className="locations-dialog" role="alertdialog" aria-modal="true" aria-labelledby="level-delete-title" aria-describedby="level-delete-desc"><h2 id="level-delete-title">Delete organization level?</h2><p id="level-delete-desc">Delete {confirmDelete.name} ({confirmDelete.code})? The backend will reject levels referenced by employees or children.</p>
      <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={deleting} onClick={() => setConfirmDelete(null)}>Cancel</Button><Button type="button" variant="primary" disabled={deleting} onClick={remove}>{deleting ? 'Deleting…' : 'Confirm delete'}</Button></div></section></div>}
  </div>;
}
