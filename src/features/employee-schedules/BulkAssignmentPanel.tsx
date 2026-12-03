import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { levelsApi, type OrganizationLevel } from '../levels/levels';
import { employeesApi, type Employee } from '../employees/employees';
import { schedulesApi, type Schedule } from '../schedules/schedules';
import { bulkAssignmentsApi, type BulkAssignmentPayload, type BulkAssignmentPreview } from './employeeSchedules';
import { Button } from '../../components/ui';

/** Bulk assignment: exact organization level; server enforces trusted location scope. */
export function BulkAssignmentPanel({ session, onUnauthorized, onClose, onApplied }: {
  session: AuthSession; onUnauthorized: () => void; onClose: () => void; onApplied: () => void;
}) {
  const [levels, setLevels] = useState<OrganizationLevel[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [levelId, setLevelId] = useState(0);
  const [scheduleId, setScheduleId] = useState(0);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mode, setMode] = useState<'all'|'selected'>('all');
  const [page, setPage] = useState(1);
  const [candidates, setCandidates] = useState<Employee[]>([]);
  const [totalCandidates, setTotalCandidates] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [preview, setPreview] = useState<BulkAssignmentPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fail = useCallback((reason: unknown) => {
    if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
    if (reason instanceof ApiError && reason.status === 403) setError('Access denied: schedule permission or employee location scope.');
    else if (reason instanceof ApiError && reason.status === 409) setError('Selection changed or schedule overlaps. Review and preview again.');
    else setError(reason instanceof Error ? reason.message : 'Unable to load or apply assignments.');
  }, [onUnauthorized]);
  const invalidate = () => { setPreview(null); setError(''); };
  useEffect(() => {
    const abort = new AbortController();
    Promise.all([levelsApi.listAll(session, abort.signal), (async () => {
      const all: Schedule[] = [];
      for (let p=1;p<=100;p++) {
        const result=await schedulesApi.list(session,p,20,abort.signal);
        all.push(...result.data);
        if (p*result.meta.limit >= result.meta.total) return all;
      }
      throw new Error('Schedule directory exceeds supported lookup size.');
    })()]).then(([ls,ss]) => {
      if (!abort.signal.aborted) {setLevels(ls);setSchedules(ss.filter(s=>s.is_active));}
    }).catch(reason=>{if (!abort.signal.aborted) fail(reason);});
    return () => abort.abort();
  }, [session, fail]);
  useEffect(() => {
    if (!levelId) {setCandidates([]);setTotalCandidates(0);return;}
    const abort=new AbortController();setLoading(true);
    employeesApi.list(session,page,{level_id:levelId,status:'active'},abort.signal).then(result=>{
      if(!abort.signal.aborted){setCandidates(result.data);setTotalCandidates(result.meta.total);}
    }).catch(reason=>{if(!abort.signal.aborted)fail(reason);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});
    return () => abort.abort();
  },[session,levelId,page,fail]);
  const payload = (): BulkAssignmentPayload => ({
    level_id:levelId,all_in_level:mode==='all',employee_ids:mode==='all'?[]:selected,
    schedule_id:scheduleId,effective_from:from,effective_to:to||null,
  });
  const validate = (): boolean => {
    if (!levelId || !scheduleId || !from || !to || to<from) {setError('Select a level, schedule, and valid start/end dates.');return false;}
    if (mode==='selected' && !selected.length){setError('Select at least one employee.');return false;}
    return true;
  };
  async function runPreview() {
    if (!validate()) return;
    setBusy(true);setError('');setPreview(null);
    try {setPreview(await bulkAssignmentsApi.preview(session,payload()));}
    catch(reason){fail(reason);}finally{setBusy(false);}
  }
  async function apply() {
    if (!preview || !preview.can_apply || !validate())return;
    setBusy(true);setError('');
    try {
      const result=await bulkAssignmentsApi.apply(session,{...payload(),expected_selection_hash:preview.selection_hash});
      if (result.created_count !== preview.employee_count) throw new Error("Unexpected created assignment count; verify before retrying.");
      onApplied();
    }catch(reason){setPreview(null);fail(reason);}finally{setBusy(false);}
  }
  return <div className="locations-backdrop">
    <section className="locations-dialog ta-bulk-assign-dialog" role="dialog" aria-modal="true" aria-labelledby="bulk-assignment-title">
      <div className="ta-bulk-assign-heading">
        <h2 id="bulk-assignment-title">Bulk schedule assignment</h2>
        <p>Assign one schedule to a group of employees. Check conflicts before saving.</p>
      </div>
      <div className="ta-bulk-assign-form">
        <label className="ta-bulk-assign-field">Organization Level <span aria-hidden="true">*</span>
          <select value={levelId || ''} onChange={e => { setLevelId(Number(e.target.value)); setPage(1); setSelected([]); invalidate(); }}>
            <option value="">Choose organization level</option>
            {levels.map(l => <option key={l.id} value={l.id}>{l.code} — {l.name}</option>)}
          </select>
        </label>
        <fieldset className="ta-bulk-assign-selection">
          <legend>Employees</legend>
          <label className="ta-bulk-assign-option">
            <input type="radio" name="bulk-employee-mode" checked={mode === 'all'} onChange={() => { setMode('all'); invalidate(); }}/>
            <span>All active employees in this organization level</span>
          </label>
          <label className="ta-bulk-assign-option">
            <input type="radio" name="bulk-employee-mode" checked={mode === 'selected'} onChange={() => { setMode('selected'); invalidate(); }}/>
            <span>Select specific employees</span>
          </label>
          <p className="ta-bulk-assign-hint">Only direct members of this level are included, subject to location access. Maximum 500 employees per batch.</p>
          {mode === 'selected' && <div className="ta-bulk-assign-picker">
            <div className="ta-bulk-assign-counter">{selected.length} selected · Page {page} · {totalCandidates} matching employees</div>
            <div className="ta-bulk-assign-candidates">
              {loading ? <span className="ta-bulk-assign-hint">Loading employees…</span> : candidates.length === 0 ? <span className="ta-bulk-assign-hint">No employees on this page.</span> : candidates.map(e =>
                <label className="ta-bulk-assign-option ta-bulk-assign-candidate" key={e.id}>
                  <input type="checkbox" checked={selected.includes(e.id)} onChange={ev => { setSelected(old => ev.target.checked ? [...old, e.id] : old.filter(id => id !== e.id)); invalidate(); }}/>
                  <span><strong>{e.emp_code}</strong> — {e.name}</span>
                </label>
              )}
            </div>
            <div className="ta-bulk-assign-paging">
              <button type="button" onClick={() => { setSelected(old => Array.from(new Set([...old, ...candidates.map(e => e.id)]))); invalidate(); }}>Select this page</button>
              <button type="button" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</button>
              <button type="button" disabled={page * 20 >= totalCandidates} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>}
        </fieldset>
        <label className="ta-bulk-assign-field">Schedule <span aria-hidden="true">*</span>
          <select value={scheduleId || ''} onChange={e => { setScheduleId(Number(e.target.value)); invalidate(); }}>
            <option value="">Choose schedule</option>
            {schedules.map(s => <option value={s.id} key={s.id}>{s.code} — {s.name}</option>)}
          </select>
        </label>
        <div className="ta-bulk-assign-dates">
          <label className="ta-bulk-assign-field">Effective from <span aria-hidden="true">*</span>
            <input type="date" value={from} onChange={e => { setFrom(e.target.value); invalidate(); }}/>
          </label>
          <label className="ta-bulk-assign-field">Effective to <span aria-hidden="true">*</span>
            <input type="date" value={to} min={from || undefined} onChange={e => { setTo(e.target.value); invalidate(); }}/>
          </label>
        </div>
        {preview && <div className={preview.can_apply ? 'locations-notice ta-bulk-assign-feedback' : 'locations-error ta-bulk-assign-feedback'} role="status">
          <strong>Preview: {preview.employee_count} employees · {preview.conflict_count} conflicts</strong>
          {preview.conflict_count > 0 && <p>Resolve all conflicts before applying. No assignments have been saved.</p>}
          {preview.can_apply && <p>Apply saves all assignments together. Selection and conflicts are checked again.</p>}
        </div>}
        {error && <div className="locations-error ta-bulk-assign-feedback" role="alert">{error}</div>}
      </div>
      <div className="locations-dialog-actions ta-bulk-assign-actions">
        <Button variant="filter" type="button" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button variant="filter" type="button" disabled={busy || loading} onClick={runPreview}>{busy ? 'Checking…' : 'Preview'}</Button>
        <Button variant="primary" type="button" disabled={busy || !preview?.can_apply} onClick={apply}>Apply to {preview?.employee_count ?? 0} employees</Button>
      </div>
    </section>
  </div>;
}
