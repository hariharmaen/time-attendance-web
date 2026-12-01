import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Building2, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { locationsManagementApi, type Location, type LocationPayload } from './locations';

type Editor = { mode: 'create' } | { mode: 'edit'; location: Location };
const PAGE_SIZE = 20;
const blank: LocationPayload = { code: '', name: '', is_active: true };

function requestMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Access denied (403). Your account has read-only access. Ask an administrator for location write permission.';
    if (error.status === 409) return 'Conflict (409). The location code is already used, or this location is still referenced.';
    if (error.status === 400) return 'Validation failed (400). Check code and name.';
    if (error.status === 404) return 'Location not found (404). Refresh the list.';
    return error.message;
  }
  return 'Unable to complete the request.';
}

export function LocationsPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [items, setItems] = useState<Location[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<LocationPayload>(blank);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Location | null>(null);

  const reload = useCallback(() => setRefreshKey(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    locationsManagementApi.list(session, page, PAGE_SIZE, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setItems(result.data);
        setTotal(result.meta.total);
        if (page > 1 && result.meta.total <= (page - 1) * PAGE_SIZE) setPage(Math.max(1, page - 1));
      })
      .catch(reason => {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
        setItems([]);
        setTotal(0);
        setError(requestMessage(reason));
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, page, refreshKey, onUnauthorized]);

  function openCreate() { setNotice(''); setError(''); setForm({ ...blank }); setEditor({ mode: 'create' }); }
  function openEdit(location: Location) {
    setNotice(''); setError('');
    setForm({ code: location.code, name: location.name, is_active: location.is_active });
    setEditor({ mode: 'edit', location });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const payload: LocationPayload = { code: form.code.trim(), name: form.name.trim(), is_active: form.is_active };
    if (!payload.code || payload.code.length > 15 || !payload.name || payload.name.length > 60) {
      setError('Code must be 1–15 characters and name must be 1–60 characters.');
      return;
    }
    setSaving(true); setError(''); setNotice('');
    try {
      if (editor.mode === 'create') await locationsManagementApi.create(session, payload);
      else await locationsManagementApi.update(session, editor.location.id, payload);
      setEditor(null);
      setNotice('Location saved successfully.');
      if (editor.mode === 'create') setPage(1);
      reload();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(requestMessage(reason));
    } finally { setSaving(false); }
  }
  async function remove() {
    if (!confirmDelete || deleting !== null) return;
    const target = confirmDelete;
    setDeleting(target.id); setError(''); setNotice('');
    try {
      await locationsManagementApi.remove(session, target.id);
      setConfirmDelete(null);
      setNotice('Location deleted successfully.');
      reload();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(requestMessage(reason));
      setConfirmDelete(null);
    } finally { setDeleting(null); }
  }

  return <div className="locations-management">
    <div className="title-row"><div><div className="page-kicker">ATTENDANCE DEVICES / MASTER DATA</div><h1>Device Locations</h1><p>Manage physical installation locations of attendance devices.</p></div>
      <div className="title-actions"><Button variant="filter" onClick={reload} disabled={loading}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={openCreate}><Plus size={16}/> Add device location</Button></div></div>
    <div className="locations-guidance"><Building2 size={17}/> Write access is checked by the backend. The current development reporting account may only have read permission.</div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {error && <div className="locations-error" role="alert"><AlertCircle size={17}/>{error}</div>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Device location directory</h3><p>Server pagination · {total} records</p></div></div>
      {loading ? <p className="locations-loading" role="status">Loading locations…</p> : items.length === 0 ? <EmptyState title="No device locations to display" description="Refresh or add a location with an authorized account."/> :
        <div className="table-scroll"><table><thead><tr><th>CODE</th><th>LOCATION</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{items.map(location => <tr key={location.id}>
          <td><b>{location.code}</b></td><td>{location.name}</td><td><span className={location.is_active ? 'locations-active' : 'locations-inactive'}>{location.is_active ? 'Active' : 'Inactive'}</span></td>
          <td><div className="locations-actions"><button type="button" onClick={() => openEdit(location)}>Edit</button><button type="button" onClick={() => { setNotice(''); setError(''); setConfirmDelete(location); }}>Delete</button></div></td></tr>)}</tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" disabled={loading || page === 1} onClick={() => setPage(value => value - 1)} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={loading || page * PAGE_SIZE >= total} onClick={() => setPage(value => value + 1)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    </section>
    {editor && <div className="locations-backdrop" role="presentation"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="location-form-title"><h2 id="location-form-title">{editor.mode === 'create' ? 'Add device location' : 'Edit device location'}</h2><p>Code and name are required.</p>
      <form onSubmit={save}><label htmlFor="loc-code">Code</label><input id="loc-code" value={form.code} maxLength={15} required disabled={saving} onChange={event => setForm(value => ({ ...value, code: event.target.value }))}/>
        <label htmlFor="loc-name">Name</label><input id="loc-name" value={form.name} maxLength={60} required disabled={saving} onChange={event => setForm(value => ({ ...value, name: event.target.value }))}/>
        <label className="locations-checkbox"><input type="checkbox" checked={form.is_active} disabled={saving} onChange={event => setForm(value => ({ ...value, is_active: event.target.checked }))}/> Active</label>
        {error && <p className="locations-form-error" role="alert">{error}</p>}
        <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={saving} onClick={() => { setEditor(null); setError(''); }}>Cancel</Button><Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving…' : 'Save location'}</Button></div></form></section></div>}
    {confirmDelete && <div className="locations-backdrop" role="presentation"><section className="locations-dialog" role="alertdialog" aria-modal="true" aria-labelledby="location-delete-title" aria-describedby="location-delete-desc"><h2 id="location-delete-title">Delete location?</h2><p id="location-delete-desc">Delete {confirmDelete.name} ({confirmDelete.code})? Referenced locations cannot be deleted.</p>
      <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={deleting !== null} onClick={() => setConfirmDelete(null)}>Cancel</Button><Button type="button" variant="primary" disabled={deleting !== null} onClick={remove}>{deleting !== null ? 'Deleting…' : 'Confirm delete'}</Button></div></section></div>}
  </div>;
}
