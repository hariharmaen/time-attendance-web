import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, ClipboardList, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { confirmDialog } from '../../components/confirmDialog';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { reasonsApi, type Reason, type ReasonCategory, type ReasonPayload, type ReasonFilters } from './reasons';
import { ReasonCategoriesManager } from './ReasonCategoriesManager';

const PAGE_SIZE = 20;
const blank: ReasonPayload = { code: '', name: '', category_code: null, is_active: true };
type Editor = { mode: 'create' } | { mode: 'edit'; reason: Reason };

function errorMessage(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied (403). Your account does not have the required Reasons permission.';
    if (reason.status === 409) return 'Conflict (409). The code is already used or this reason is referenced by other records.';
    if (reason.status === 400) return 'Validation failed (400). Check the code, name and category.';
    if (reason.status === 404) return 'Reason not found (404). Refresh the list.';
    return reason.message;
  }
  return 'Unable to complete the request.';
}

export function ReasonsPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [items, setItems] = useState<Reason[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<ReasonCategory[]>([]);
  const [categoryError, setCategoryError] = useState('');
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [showCategories, setShowCategories] = useState(false);
  const [categoryRefreshKey, setCategoryRefreshKey] = useState(0);
  const [categoryDraft, setCategoryDraft] = useState('');
  const [activeDraft, setActiveDraft] = useState('all');
  const [filters, setFilters] = useState<ReasonFilters>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<ReasonPayload>({ ...blank });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const reload = useCallback(() => setRefreshKey(v => v + 1), []);
  const refreshCategories = useCallback(() => { setCategoryRefreshKey(v => v + 1); reload(); }, [reload]);
  useEffect(() => {
    const controller = new AbortController();
    setCategoriesLoading(true);
    setCategoryError('');
    reasonsApi.categories(session, controller.signal).then(setCategories).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setCategories([]);
      setCategoryError('Category directory unavailable. Check reason_categories.read permission or retry.');
    }).finally(() => { if (!controller.signal.aborted) setCategoriesLoading(false); });
    return () => controller.abort();
  }, [session, onUnauthorized, categoryRefreshKey]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    reasonsApi.list(session, page, PAGE_SIZE, filters, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setItems(result.data); setTotal(result.meta.total);
      if (page > 1 && result.meta.total <= (page - 1) * PAGE_SIZE) setPage(Math.max(1, page - 1));
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setItems([]); setTotal(0); setError(errorMessage(reason));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, page, filters, refreshKey, onUnauthorized]);

  const applyFilters = () => {
    setFilters({ categoryCode: categoryDraft.trim() || undefined, isActive: activeDraft === 'all' ? undefined : activeDraft === 'active' });
    setPage(1);
  };
  function openCreate() { setNotice(''); setError(''); setForm({ ...blank }); setEditor({ mode: 'create' }); }
  function openEdit(reason: Reason) {
    setNotice(''); setError('');
    setForm({ code: reason.code, name: reason.name, category_code: reason.category_code, is_active: reason.is_active });
    setEditor({ mode: 'edit', reason });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const payload: ReasonPayload = {
      code: form.code.trim(), name: form.name.trim(),
      category_code: form.category_code?.trim() || null, is_active: form.is_active,
    };
    if (!payload.code || payload.code.length > 10 || !payload.name || payload.name.length > 60 ||
      (payload.category_code && payload.category_code.length > 20)) {
      setError('Code must be 1–10 characters, name 1–60, and category code up to 20.'); return;
    }
    setSaving(true); setError(''); setNotice('');
    try {
      if (editor.mode === 'create') await reasonsApi.create(session, payload);
      else await reasonsApi.update(session, editor.reason.code, payload);
      setEditor(null); setNotice('Reason saved successfully.');
      if (editor.mode === 'create') setPage(1);
      reload();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(errorMessage(reason));
    } finally { setSaving(false); }
  }
  async function remove(reason: Reason) {
    if (deleting || saving) return;
    if (!(await confirmDialog({ title: 'Delete reason?', message: `Delete ${reason.name} (${reason.code})? Reasons referenced by employee requests cannot be deleted.`, confirmText: 'Delete reason', destructive: true }))) return;
    setDeleting(true); setError(''); setNotice('');
    try {
      await reasonsApi.remove(session, reason.code);
      setNotice('Reason deleted successfully.'); reload();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { onUnauthorized(); return; }
      setError(errorMessage(error));
    } finally { setDeleting(false); }
  }

  const categoryName = (code: string | null) => code ? (categories.find(c => c.code === code)?.name || code) : '—';
  return <div className="locations-management">
    <div className="title-row"><div><div className="page-kicker">REQUESTS / MASTER DATA</div><h1>Reasons</h1><p>Manage reason codes used for employee requests.</p></div><div className="title-actions">
      <Button variant="filter" onClick={reload} disabled={loading}><RefreshCw size={16}/> Refresh</Button>
      <Button variant="filter" onClick={() => setShowCategories(v => !v)}>{showCategories ? 'Hide categories' : 'Manage categories'}</Button>
      <Button variant="primary" onClick={openCreate}><Plus size={16}/> Add reason</Button>
    </div></div>
    <div className="locations-guidance"><ClipboardList size={17}/> All changes are authorized and validated by the backend. Deleting a referenced reason may be refused.</div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {error && !editor && <div className="locations-error" role="alert"><AlertCircle size={17}/>{error}</div>}
    {categoryError && <div className="locations-guidance" role="status">{categoryError}</div>}
    {showCategories && <ReasonCategoriesManager session={session} categories={categories} loading={categoriesLoading}
      onRefresh={refreshCategories} onUnauthorized={onUnauthorized}/>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Reason directory</h3><p>Server pagination · {total} records</p></div>
      <div className="reasons-filters"><label>Category <select value={categoryDraft} aria-label="Filter category" onChange={e => setCategoryDraft(e.target.value)}>
        <option value="">All categories</option>{categories.map(c => <option value={c.code} key={c.code}>{c.name} ({c.code})</option>)}
        {categoryDraft && !categories.some(c => c.code === categoryDraft) && <option value={categoryDraft}>{categoryDraft} (unavailable)</option>}
      </select></label>
      <label>Status <select value={activeDraft} aria-label="Filter reason status" onChange={e=>setActiveDraft(e.target.value)}><option value="all">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
      <Button variant="filter" onClick={applyFilters} disabled={loading}>Apply filters</Button>
      <Button variant="filter" onClick={()=>{setCategoryDraft('');setActiveDraft('all');setFilters({});setPage(1);}}>Clear</Button></div></div>
      {loading ? <p className="locations-loading" role="status">Loading reasons…</p> : items.length===0 ? <EmptyState title="No reasons to display" description="Try changing the filters or add a reason if you have permission."/> :
      <div className="table-scroll"><table><thead><tr><th>CODE</th><th>REASON</th><th>CATEGORY</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{items.map(item=><tr key={item.code}>
        <td><b>{item.code}</b></td><td>{item.name}</td><td>{categoryName(item.category_code)}</td><td><span className={item.is_active?'locations-active':'locations-inactive'}>{item.is_active?'Active':'Inactive'}</span></td>
        <td><div className="locations-actions"><button type="button" onClick={()=>openEdit(item)}>Edit</button><button type="button" disabled={deleting} onClick={()=>void remove(item)}>Delete</button></div></td>
      </tr>)}</tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1,Math.ceil(total/PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" disabled={loading||page===1} aria-label="Previous page" onClick={()=>setPage(v=>v-1)}><ChevronLeft size={17}/></button><button type="button" disabled={loading||page*PAGE_SIZE>=total} aria-label="Next page" onClick={()=>setPage(v=>v+1)}><ChevronRight size={17}/></button></div></div>
    </section>
    {editor && <div className="locations-backdrop" role="presentation"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="reason-form-title"><h2 id="reason-form-title">{editor.mode==='create'?'Add reason':'Edit reason'}</h2><p>Code and name are required. A category is optional.</p>
      <form onSubmit={save}><label htmlFor="reason-code">Code</label><input id="reason-code" value={form.code} maxLength={10} required disabled={saving||editor.mode==='edit'} onChange={e=>setForm(v=>({...v,code:e.target.value}))}/>
        <label htmlFor="reason-name">Name</label><input id="reason-name" value={form.name} maxLength={60} required disabled={saving} onChange={e=>setForm(v=>({...v,name:e.target.value}))}/>
        <label htmlFor="reason-category">Category (optional)</label>
        <select id="reason-category" value={form.category_code || ''} disabled={saving || !!categoryError || categoriesLoading}
          onChange={e => setForm(v => ({ ...v, category_code: e.target.value || null }))}>
          <option value="">No category</option>
          {form.category_code && !categories.some(c => c.code === form.category_code) &&
            <option value={form.category_code}>{form.category_code} (not in directory)</option>}
          {categories.map(c => <option key={c.code} value={c.code}>{c.name} ({c.code}){c.is_active ? '' : ' — inactive'}</option>)}
        </select>
        {categories.length === 0 && !categoriesLoading && !categoryError && <p>No categories yet. Close this form and select Manage categories to create one.</p>}
        {categoryError && <p role="alert">Category directory unavailable. Refresh or check permission.</p>}
        <label className="locations-checkbox"><input type="checkbox" checked={form.is_active} disabled={saving} onChange={e=>setForm(v=>({...v,is_active:e.target.checked}))}/> Active</label>
        {error && <p className="locations-form-error" role="alert">{error}</p>}
        <div className="locations-dialog-actions"><Button type="button" variant="filter" disabled={saving} onClick={()=>{setEditor(null);setError('');}}>Cancel</Button><Button type="submit" variant="primary" disabled={saving}>{saving?'Saving…':'Save reason'}</Button></div>
      </form></section></div>}
  </div>;
}
