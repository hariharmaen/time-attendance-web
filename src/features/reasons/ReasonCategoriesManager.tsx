import { useState, type FormEvent } from 'react';
import { AlertCircle, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { confirmDialog } from '../../components/confirmDialog';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { reasonsApi, type CategoryPayload, type ReasonCategory } from './reasons';

const initial: CategoryPayload = { code: '', name: '', sort_order: 0, is_active: true };
type Editor = { mode: 'create' } | { mode: 'edit'; item: ReasonCategory };

function failureMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Access denied (403). Your role needs reason_categories.create/update/delete permission for this action.';
    if (error.status === 409) return 'Conflict (409). This category code is already used or cannot be changed.';
    if (error.status === 400) return 'Validation failed (400). Check category code, name, and sort order.';
    if (error.status === 404) return 'Category not found (404). Refresh the list.';
    return error.message;
  }
  return 'Unable to complete the category request.';
}

export function ReasonCategoriesManager({ session, categories, loading, onRefresh, onUnauthorized }: {
  session: AuthSession;
  categories: ReasonCategory[];
  loading: boolean;
  onRefresh: () => void;
  onUnauthorized: () => void;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<CategoryPayload>({ ...initial });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function openCreate() { setEditor({ mode: 'create' }); setForm({ ...initial }); setError(''); setNotice(''); }
  function openEdit(item: ReasonCategory) {
    setEditor({ mode: 'edit', item });
    setForm({ code: item.code, name: item.name, sort_order: item.sort_order, is_active: item.is_active });
    setError(''); setNotice('');
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || busy) return;
    const payload = { ...form, code: form.code.trim(), name: form.name.trim() };
    if (!payload.code || payload.code.length > 20 || !payload.name || payload.name.length > 60 ||
        !Number.isSafeInteger(payload.sort_order) || payload.sort_order < 0) {
      setError('Code must be 1–20 characters, name 1–60, sort order a nonnegative integer.');
      return;
    }
    setBusy(true); setError('');
    try {
      if (editor.mode === 'create') await reasonsApi.createCategory(session, payload);
      else await reasonsApi.updateCategory(session, editor.item.code, payload);
      setEditor(null); setNotice('Category saved successfully.'); onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onUnauthorized(); return; }
      setError(failureMessage(err));
    } finally { setBusy(false); }
  }
  async function remove(item: ReasonCategory) {
    if (busy) return;
    const ok = await confirmDialog({
      title: 'Delete reason category?',
      message: `Delete ${item.name} (${item.code})? Existing reasons assigned to this category will become uncategorized.`,
      confirmText: 'Delete category', destructive: true,
    });
    if (!ok) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await reasonsApi.removeCategory(session, item.code);
      setNotice('Category deleted. Assigned reasons may now be uncategorized.'); onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onUnauthorized(); return; }
      setError(failureMessage(err));
    } finally { setBusy(false); }
  }
  return <section className="surface-card table-card" aria-label="Reason categories">
    <div className="card-header table-head"><div><h3>Reason categories</h3><p>Manage categories before assigning them to reasons.</p></div>
      <div className="title-actions"><Button variant="filter" disabled={loading || busy} onClick={onRefresh}><RefreshCw size={16}/> Refresh</Button>
      <Button variant="primary" onClick={openCreate}><Plus size={16}/> Add category</Button></div>
    </div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {error && !editor && <div className="locations-error" role="alert"><AlertCircle size={16}/>{error}</div>}
    {loading ? <p className="locations-loading">Loading categories…</p> : categories.length === 0 ?
      <EmptyState title="No reason categories yet" description="Add a category to make it available in the Reason form."/> :
      <div className="table-scroll"><table><thead><tr><th>CODE</th><th>CATEGORY</th><th>SORT</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
      <tbody>{categories.map(item => <tr key={item.code}>
        <td><b>{item.code}</b></td><td>{item.name}</td><td>{item.sort_order}</td>
        <td><span className={item.is_active ? 'locations-active' : 'locations-inactive'}>{item.is_active ? 'Active' : 'Inactive'}</span></td>
        <td><div className="locations-actions"><button type="button" onClick={() => openEdit(item)}>Edit</button>
        <button type="button" disabled={busy} onClick={() => void remove(item)}>Delete</button></div></td>
      </tr>)}</tbody></table></div>}
    {editor && <div className="locations-backdrop" role="presentation"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="category-form-title">
      <h2 id="category-form-title">{editor.mode === 'create' ? 'Add category' : 'Edit category'}</h2>
      <p>Category code and name are required.</p>
      <form onSubmit={save}>
        <label htmlFor="category-code">Code</label>
        <input id="category-code" value={form.code} maxLength={20} required disabled={busy} onChange={e => setForm(v => ({ ...v, code: e.target.value }))}/>
        <label htmlFor="category-name">Name</label>
        <input id="category-name" value={form.name} maxLength={60} required disabled={busy} onChange={e => setForm(v => ({ ...v, name: e.target.value }))}/>
        <label htmlFor="category-sort">Sort order</label>
        <input id="category-sort" type="number" min={0} step={1} value={form.sort_order} required disabled={busy}
          onChange={e => setForm(v => ({ ...v, sort_order: Number(e.target.value) }))}/>
        <label className="locations-checkbox"><input type="checkbox" checked={form.is_active} disabled={busy}
          onChange={e => setForm(v => ({ ...v, is_active: e.target.checked }))}/> Active</label>
        {error && <p className="locations-form-error" role="alert">{error}</p>}
        <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={busy} onClick={() => { setEditor(null); setError(''); }}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save category'}</Button></div>
      </form>
    </section></div>}
  </section>;
}
