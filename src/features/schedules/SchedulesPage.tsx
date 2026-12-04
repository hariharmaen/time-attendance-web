import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import { levelsApi, type OrganizationLevel } from '../levels/levels';
import { worktimesApi, type Worktime } from '../worktimes/worktimes';
import { schedulesApi, type Schedule, type ScheduleDetail, type SchedulePayload, type DetailPayload } from './schedules';
import { holidaysApi, type Holiday } from './holidays';
import { WeeklyRotationPanel } from './WeeklyRotationPanel';
import { ScheduleCalendarEditor } from './ScheduleCalendarEditor';

const PAGE_SIZE = 20;
type ScheduleEditor = { mode: 'create' } | { mode: 'edit'; row: Schedule };
type DetailEditor = { mode: 'create' } | { mode: 'edit'; row: ScheduleDetail };
const blankSchedule: SchedulePayload = { code: '', name: '', level_id: null, is_active: true };
const blankDetail: DetailPayload = { work_date: '', worktime_id: 0 };
type BulkForm = { from: string; to: string; worktime_id: number; weekdays: number[]; skipHolidays: boolean };
type BulkPreview = { scheduleId: number; dates: string[]; existing: string[]; holidays: string[]; toCreate: string[] };
const blankBulk: BulkForm = { from: '', to: '', worktime_id: 0, weekdays: [1, 2, 3, 4, 5], skipHolidays: true };
const weekNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MAX_BULK_DAYS = 31;
function dateUTC(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Select valid dates.');
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Select valid dates.');
  return date;
}
function bulkDates(form: BulkForm): string[] {
  const from = dateUTC(form.from).getTime();
  const to = dateUTC(form.to).getTime();
  const days = Math.round((to - from) / 86400000) + 1;
  if (days < 1 || days > MAX_BULK_DAYS) throw new Error(`Date range must be 1–${MAX_BULK_DAYS} days.`);
  if (form.weekdays.length === 0) throw new Error('Select at least one weekday.');
  const chosen = new Set(form.weekdays);
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(from + i * 86400000);
    if (chosen.has(day.getUTCDay())) dates.push(day.toISOString().slice(0, 10));
  }
  return dates;
}
async function allScheduleDates(session: AuthSession, scheduleId: number): Promise<ScheduleDetail[]> {
  const rows: ScheduleDetail[] = [];
  for (let page = 1; page <= 100; page++) {
    const response = await schedulesApi.listDetails(session, scheduleId, page);
    rows.push(...response.data);
    if (page * response.meta.limit >= response.meta.total) return rows;
    if (response.data.length === 0) throw new Error('Schedule pagination stopped unexpectedly.');
  }
  throw new Error('Too many schedule dates to safely preview.');
}

function nextDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + 1);
  return parsed.toISOString().slice(0, 10);
}
function shortTime(value: string | null): string { return value ? value.slice(0, 5) : '—'; }
function safeWorktimeColor(value: string | null): string | undefined {
  return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : undefined;
}

function message(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied (403). Check schedules / schedule-details permissions.';
    if (reason.status === 404) return 'Record not found. Refresh the list.';
    if (reason.status === 409) return 'Conflict (409). Check duplicate codes, dates, or existing assignments.';
    if (reason.status === 400) return 'Invalid schedule data (400). Check fields and date.';
    return reason.message;
  }
  return 'Unable to complete the schedule request.';
}

export function SchedulesPage({ session, onUnauthorized }: { session: AuthSession; onUnauthorized: () => void }) {
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [rows, setRows] = useState<Schedule[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [levels, setLevels] = useState<OrganizationLevel[]>([]);
  const [worktimes, setWorktimes] = useState<Worktime[]>([]);
  const [levelsError, setLevelsError] = useState('');
  const [worktimesError, setWorktimesError] = useState('');
  const [editor, setEditor] = useState<ScheduleEditor | null>(null);
  const [form, setForm] = useState<SchedulePayload>({ ...blankSchedule });
  const [confirmDelete, setConfirmDelete] = useState<Schedule | null>(null);
  const [selected, setSelected] = useState<Schedule | null>(null);
  const [detailRows, setDetailRows] = useState<ScheduleDetail[]>([]);
  const [detailPage, setDetailPage] = useState(1);
  const [detailTotal, setDetailTotal] = useState(0);
  const [detailReload, setDetailReload] = useState(0);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailEditor, setDetailEditor] = useState<DetailEditor | null>(null);
  const [detailForm, setDetailForm] = useState<DetailPayload>({ ...blankDetail });
  const [detailDelete, setDetailDelete] = useState<ScheduleDetail | null>(null);
  const [copyFrom, setCopyFrom] = useState<ScheduleDetail | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [rotationOpen, setRotationOpen] = useState(false);
  const [calendarDirty, setCalendarDirty] = useState(false);
  const [calendarBusy, setCalendarBusy] = useState(false);
  const [calendarReload, setCalendarReload] = useState(0);
  const [listVisible, setListVisible] = useState(false);
  const [bulkForm, setBulkForm] = useState<BulkForm>({ ...blankBulk });
  const [bulkPreview, setBulkPreview] = useState<BulkPreview | null>(null);
  const [bulkError, setBulkError] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [holidaysError, setHolidaysError] = useState('');
  const [holidaysLoading, setHolidaysLoading] = useState(false);
  const refresh = useCallback(() => setReload(n => n + 1), []);
  const refreshDetails = useCallback(() => setDetailReload(n => n + 1), []);
  const failure = (reason: unknown, set: (value: string) => void) => {
    if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
    set(message(reason));
  };

  useEffect(() => {
    const ctrl = new AbortController(); setLoading(true); setError('');
    schedulesApi.list(session, page, PAGE_SIZE, ctrl.signal).then(result => {
      if (ctrl.signal.aborted) return;
      setRows(result.data); setTotal(result.meta.total);
      if (page > 1 && (page - 1) * PAGE_SIZE >= result.meta.total) setPage(p => Math.max(1, p - 1));
    }).catch(reason => { if (!ctrl.signal.aborted) { setRows([]); setTotal(0); failure(reason, setError); } })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [session, onUnauthorized, page, reload]);

  useEffect(() => {
    const ctrl = new AbortController();
    levelsApi.listAll(session, ctrl.signal).then(data => { if (!ctrl.signal.aborted) { setLevels(data); setLevelsError(''); } })
      .catch(reason => { if (!ctrl.signal.aborted) failure(reason, setLevelsError); });
    const loadWorktimes = async () => {
      const found: Worktime[] = [];
      for (let p = 1; p <= 100; p++) {
        const result = await worktimesApi.list(session, p, 20, ctrl.signal);
        found.push(...result.data);
        if (p * result.meta.limit >= result.meta.total) return found;
        if (!result.data.length) throw new Error('Worktimes pagination stopped unexpectedly.');
      }
      throw new Error('Too many worktimes to show in dropdown.');
    };
    loadWorktimes().then(data => { if (!ctrl.signal.aborted) { setWorktimes(data); setWorktimesError(''); } })
      .catch(reason => { if (!ctrl.signal.aborted) failure(reason, setWorktimesError); });
    return () => ctrl.abort();
  }, [session, onUnauthorized]);

  useEffect(() => {
    if (!selected) { setDetailRows([]); setDetailTotal(0); return; }
    const ctrl = new AbortController(); setDetailLoading(true); setDetailError('');
    schedulesApi.listDetails(session, selected.id, detailPage, ctrl.signal).then(result => {
      if (ctrl.signal.aborted) return;
      setDetailRows(result.data); setDetailTotal(result.meta.total);
      if (detailPage > 1 && (detailPage - 1) * PAGE_SIZE >= result.meta.total) setDetailPage(p => Math.max(1, p - 1));
    }).catch(reason => { if (!ctrl.signal.aborted) { setDetailRows([]); setDetailTotal(0); failure(reason, setDetailError); } })
      .finally(() => { if (!ctrl.signal.aborted) setDetailLoading(false); });
    return () => ctrl.abort();
  }, [session, onUnauthorized, selected, detailPage, detailReload]);

  useEffect(() => {
    if (!selected || detailRows.length === 0) { setHolidays([]); setHolidaysError(''); setHolidaysLoading(false); return; }
    const ctrl = new AbortController();
    const dates = detailRows.map(item => item.work_date).sort();
    setHolidaysLoading(true); setHolidaysError('');
    holidaysApi.listRange(session, dates[0], nextDate(dates[dates.length - 1]), ctrl.signal)
      .then(data => { if (!ctrl.signal.aborted) setHolidays(data); })
      .catch(reason => { if (!ctrl.signal.aborted) {
        if (reason instanceof ApiError && reason.status === 401) onUnauthorized();
        else setHolidaysError(reason instanceof ApiError && reason.status === 403
          ? 'Holiday markers unavailable (holidays.read permission required).'
          : 'Holiday markers unavailable. Refresh dates to retry.');
        setHolidays([]);
      } })
      .finally(() => { if (!ctrl.signal.aborted) setHolidaysLoading(false); });
    return () => ctrl.abort();
  }, [session, onUnauthorized, selected, detailRows]);

  const levelNames = new Map(levels.map(l => [l.id, l.name]));
  const worktimeNames = new Map(worktimes.map(w => [w.id, `${w.name} (${w.code})`]));
  const worktimeById = new Map(worktimes.map(w => [w.id, w]));
  const holidayByDate = new Map(holidays.map(h => [h.holiday_date, h]));
  function openBulk() {
    if (!selected || busy) return;
    setBulkForm({ ...blankBulk, weekdays: [...blankBulk.weekdays] });
    setBulkPreview(null); setBulkError(''); setBulkOpen(true);
  }
  async function calculateBulkPreview(): Promise<BulkPreview> {
    if (!selected) throw new Error('Select a schedule.');
    if (!Number.isSafeInteger(bulkForm.worktime_id) || bulkForm.worktime_id <= 0 ||
        !worktimes.some(w => w.id === bulkForm.worktime_id)) throw new Error('Select an available worktime.');
    const dates = bulkDates(bulkForm);
    const [details, holidayRows] = await Promise.all([
      allScheduleDates(session, selected.id),
      holidaysApi.listRange(session, bulkForm.from, bulkForm.to),
    ]);
    const existingDates = new Set(details.map(d => d.work_date));
    const holidayDates = new Set(holidayRows.map(h => h.holiday_date));
    const existing = dates.filter(d => existingDates.has(d));
    const holidayCandidates = dates.filter(d => holidayDates.has(d) && !existingDates.has(d));
    const toCreate = dates.filter(d => !existingDates.has(d) && (!bulkForm.skipHolidays || !holidayDates.has(d)));
    return { scheduleId: selected.id, dates, existing, holidays: holidayCandidates, toCreate };
  }
  async function previewBulk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy || bulkLoading) return;
    setBulkLoading(true); setBulkError(''); setBulkPreview(null);
    try { setBulkPreview(await calculateBulkPreview()); }
    catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) onUnauthorized();
      else setBulkError(reason instanceof ApiError && reason.status === 403
        ? 'Cannot preview: schedules.read and holidays.read permissions are required.' : message(reason) === 'Unable to complete the schedule request.' && reason instanceof Error ? reason.message : message(reason));
    }
    finally { setBulkLoading(false); }
  }
  async function applyBulk() {
    if (!selected || !bulkPreview || busy || bulkLoading || bulkPreview.scheduleId !== selected.id) return;
    setBulkLoading(true); setBulkError('');
    try {
      const current = await calculateBulkPreview();
      if (current.toCreate.join('|') !== bulkPreview.toCreate.join('|') ||
          current.existing.join('|') !== bulkPreview.existing.join('|') ||
          current.holidays.join('|') !== bulkPreview.holidays.join('|')) {
        setBulkPreview(null);
        setBulkError('Schedule dates or holidays changed. Review the assignment again.');
        return;
      }
      setBusy(true);
      let inserted = 0;
      try {
        for (const date of current.toCreate) {
          await schedulesApi.createDetail(session, selected.id, { work_date: date, worktime_id: bulkForm.worktime_id });
          inserted++;
        }
        setNotice(`Bulk assignment complete: ${inserted} added; ${current.existing.length} existing skipped; ${bulkForm.skipHolidays ? current.holidays.length : 0} holidays skipped.`);
        setBulkOpen(false); setBulkPreview(null); setDetailPage(1); refreshDetails(); setCalendarReload(n => n + 1);
      } catch (reason) {
        setBulkPreview(null); setDetailPage(1); refreshDetails();
        if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
        setBulkError(`${inserted} date(s) saved before stopping. Remaining dates were not processed. ${reason instanceof ApiError && reason.status === 409 ? 'A date conflicted with another assignment.' : message(reason)} Refresh and review before retrying.`);
      } finally { setBusy(false); }
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) onUnauthorized();
      else setBulkError(reason instanceof Error ? reason.message : message(reason));
    } finally { setBulkLoading(false); }
  }
  async function copyNextDay() {
    if (calendarDirty || calendarBusy || !selected || !copyFrom || busy || holidaysLoading || !!holidaysError) return;
    const payload: DetailPayload = { work_date: nextDate(copyFrom.work_date), worktime_id: copyFrom.worktime_id };
    setBusy(true); setDetailError('');
    try {
      await schedulesApi.createDetail(session, selected.id, payload);
      setNotice(`Copied worktime to ${payload.work_date}.`); setCopyFrom(null); setDetailPage(1); refreshDetails(); setCalendarReload(n => n + 1);
    } catch (reason) { setCopyFrom(null); failure(reason, setDetailError); }
    finally { setBusy(false); }
  }
  function beginCreate() { setForm({ ...blankSchedule }); setEditor({ mode: 'create' }); setNotice(''); setError(''); }
  function beginEdit(row: Schedule) { setForm({ code: row.code, name: row.name, level_id: row.level_id, is_active: row.is_active }); setEditor({ mode: 'edit', row }); setNotice(''); setError(''); }
  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editor || busy) return;
    const payload = { ...form, code: form.code.trim(), name: form.name.trim() };
    if (!payload.code || payload.code.length > 20 || !payload.name || payload.name.length > 80 ||
        (payload.level_id !== null && (!Number.isSafeInteger(payload.level_id) || payload.level_id < 1))) {
      setError('Code must be 1–20 characters; name 1–80 characters.'); return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      if (editor.mode === 'create') await schedulesApi.create(session, payload);
      else await schedulesApi.update(session, editor.row.id, payload);
      setEditor(null); setNotice('Schedule saved successfully.');
      if (editor.mode === 'create') setPage(1);
      refresh();
    } catch (reason) { failure(reason, setError); } finally { setBusy(false); }
  }
  async function removeSchedule() {
    if (!confirmDelete || busy) return;
    setBusy(true); setError('');
    try { await schedulesApi.remove(session, confirmDelete.id); setNotice('Schedule deleted.'); setConfirmDelete(null);
      if (selected?.id === confirmDelete.id) setSelected(null); refresh(); }
    catch (reason) {
      setConfirmDelete(null);
      if (reason instanceof ApiError && reason.status === 409) {
        setError('Cannot delete this schedule because it has assigned worktimes or employees. Remove the assignments first, or deactivate the schedule.');
      } else failure(reason, setError);
    }
    finally { setBusy(false); }
  }
  function beginDetailCreate() { if (calendarDirty || calendarBusy || !selected) return; setDetailForm({ ...blankDetail }); setDetailEditor({ mode: 'create' }); setDetailError(''); }
  function beginDetailEdit(row: ScheduleDetail) { if (calendarDirty || calendarBusy) return; setDetailForm({ work_date: row.work_date, worktime_id: row.worktime_id }); setDetailEditor({ mode: 'edit', row }); setDetailError(''); }
  async function saveDetail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (calendarDirty || calendarBusy || !selected || !detailEditor || busy) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(detailForm.work_date) || !Number.isSafeInteger(detailForm.worktime_id) || detailForm.worktime_id < 1) {
      setDetailError('Select a valid date and worktime.'); return;
    }
    setBusy(true); setDetailError(''); setNotice('');
    try {
      if (detailEditor.mode === 'create') await schedulesApi.createDetail(session, selected.id, detailForm);
      else await schedulesApi.updateDetail(session, selected.id, detailEditor.row.id, detailForm);
      setDetailEditor(null); setNotice('Schedule date saved.'); if (detailEditor.mode === 'create') setDetailPage(1); refreshDetails(); setCalendarReload(n => n + 1);
    } catch (reason) { failure(reason, setDetailError); } finally { setBusy(false); }
  }
  async function removeDetail() {
    if (calendarDirty || calendarBusy || !selected || !detailDelete || busy) return;
    setBusy(true); setDetailError('');
    try { await schedulesApi.removeDetail(session, selected.id, detailDelete.id); setDetailDelete(null); setNotice('Schedule date removed.'); refreshDetails(); setCalendarReload(n => n + 1); }
    catch (reason) { setDetailDelete(null); failure(reason, setDetailError); } finally { setBusy(false); }
  }
  return <div className="locations-management">
    <div className="title-row"><div><div className="page-kicker">SCHEDULING / MASTER DATA</div><h1>Schedules</h1><p>Define schedules and assign worktimes to dates.</p></div>
      <div className="title-actions"><Button variant="filter" disabled={loading} onClick={refresh}><RefreshCw size={16}/> Refresh</Button><Button variant="primary" onClick={beginCreate} disabled={calendarBusy}><Plus size={16}/> Add schedule</Button></div></div>
    {notice && <div className="locations-notice" role="status">{notice}</div>}
    {error && !editor && <div className="locations-error" role="alert"><AlertCircle size={17}/>{error}</div>}
    {levelsError && <div className="locations-error" role="status"><AlertCircle size={17}/>{levelsError}</div>}
    <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Schedule directory</h3><p>Server pagination · {total} records</p></div></div>
      {loading ? <p className="locations-loading" role="status">Loading schedules…</p> : rows.length === 0 ? <EmptyState title="No schedules found" description="Add a schedule when you have permission."/> :
      <div className="table-scroll"><table><thead><tr><th>CODE</th><th>NAME</th><th>ORGANIZATION</th><th>ACTIVE</th><th>ACTIONS</th></tr></thead><tbody>
        {rows.map(row => <tr key={row.id}><td><b>{row.code}</b></td><td>{row.name}</td><td>{row.level_id === null ? 'All levels' : levelNames.get(row.level_id) ?? `Level #${row.level_id}`}</td><td>{row.is_active ? 'Active' : 'Inactive'}</td>
          <td><div className="locations-actions"><button type="button" onClick={() => { if (selected?.id === row.id || calendarBusy || (calendarDirty && !window.confirm('Discard pending calendar edits before switching schedules?'))) return; setCalendarDirty(false); setCalendarBusy(false); setSelected(row);setDetailPage(1);setBulkOpen(false);setBulkPreview(null);setListVisible(false);}}>Dates / Worktimes</button><button type="button" onClick={() => beginEdit(row)} disabled={calendarBusy || (calendarDirty && selected?.id === row.id)}>Edit</button><button type="button" onClick={() => {setError('');setConfirmDelete(row);}} disabled={calendarBusy || (calendarDirty && selected?.id === row.id)}>Delete</button></div></td></tr>)}
      </tbody></table></div>}
      <div className="table-foot"><span>Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" disabled={loading || page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={loading || page * PAGE_SIZE >= total} onClick={() => setPage(p => p + 1)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    </section>
    {selected && <section className="surface-card table-card"><div className="card-header table-head"><div><h3>Worktime by date — {selected.name}</h3><p>Assign one worktime for each work date.</p></div><div className="title-actions"><Button variant="filter" onClick={() => {refreshDetails();setCalendarReload(n => n + 1);}} disabled={calendarDirty || calendarBusy}>Refresh dates</Button><Button variant="primary" onClick={beginDetailCreate} disabled={calendarDirty || calendarBusy || !!worktimesError || worktimes.length === 0}><Plus size={16}/> Add date</Button><Button variant="filter" onClick={openBulk} disabled={calendarDirty || calendarBusy || !!worktimesError || worktimes.length === 0 || busy}>Bulk assign</Button><Button variant="filter" onClick={() => setRotationOpen(true)} disabled={calendarDirty || calendarBusy || !!worktimesError || worktimes.length === 0 || busy}>Weekly rotation</Button><Button variant="filter" onClick={() => { if (calendarBusy || (calendarDirty && !window.confirm('Discard pending calendar edits and close?'))) return; setSelected(null); setCalendarDirty(false); }}>Close</Button></div></div>
      <ScheduleCalendarEditor key={selected.id} session={session} schedule={selected} worktimes={worktimes} onUnauthorized={onUnauthorized} onDirtyChange={setCalendarDirty} onBusyChange={setCalendarBusy} refreshToken={calendarReload} onSaved={() => { setDetailPage(1); refreshDetails(); }}/>
      <div className="ta-calendar-list-toggle"><button type="button" onClick={() => setListVisible(v => !v)} aria-expanded={listVisible}>{listVisible ? 'Hide' : 'Show'} List View ({detailTotal} schedule dates)</button><span>Existing date-by-date actions are still available in List View.</span></div>
      {worktimesError && <div className="locations-error" role="status"><AlertCircle size={17}/>{worktimesError}</div>}
      {detailError && !detailEditor && <div className="locations-error" role="alert"><AlertCircle size={17}/>{detailError}</div>}
      {holidaysError && <div className="locations-error" role="status"><AlertCircle size={17}/>{holidaysError}</div>}
      {listVisible && (detailLoading ? <p className="locations-loading">Loading dates…</p> : detailRows.length === 0 ? <EmptyState title="No dates configured" description="Add a date and select a worktime."/> :
        <div className="table-scroll"><table><thead><tr><th>DATE / HOLIDAY</th><th>WORKTIME / HOURS</th><th>BREAK / TYPE</th><th>ACTIONS</th></tr></thead><tbody>
          {detailRows.map(d => {
            const w = worktimeById.get(d.worktime_id);
            const holiday = holidayByDate.get(d.work_date);
            const color = safeWorktimeColor(w?.color ?? null);
            return <tr key={d.id}>
              <td><strong>{d.work_date}</strong>{holiday && <div className="schedule-holiday-label" title={holiday.name}>Holiday: {holiday.name} ({holiday.is_national ? 'National' : 'Other'})</div>}</td>
              <td><div className="schedule-worktime-cell"><span className="schedule-color-mark" style={{ backgroundColor: color ?? 'transparent', borderColor: color ?? 'currentColor' }} aria-hidden="true"/><div>
                <strong>{worktimeNames.get(d.worktime_id) ?? `Worktime #${d.worktime_id}`}</strong>
                <div className="schedule-worktime-sub">{w ? `${shortTime(w.begin_time)} – ${shortTime(w.end_time)}` : 'Worktime details unavailable'}</div>
              </div></div></td>
              <td>{w ? <><div>{w.break_minutes} min break{w.begin_lunch && w.end_lunch ? ` · ${shortTime(w.begin_lunch)}–${shortTime(w.end_lunch)}` : ''}</div>
                <div className="schedule-worktime-sub">{w.is_overnight ? 'Overnight' : 'Regular'} · {w.is_holiday ? 'Holiday worktime' : 'Standard worktime'}</div></> : '—'}</td>
              <td><div className="locations-actions"><button type="button" onClick={() => beginDetailEdit(d)} disabled={calendarDirty || calendarBusy}>Edit</button><button type="button" onClick={() => setCopyFrom(d)} disabled={calendarDirty || calendarBusy || holidaysLoading || !!holidaysError || busy} title="Copy this worktime to the following date">Copy next day</button><button type="button" onClick={() => setDetailDelete(d)} disabled={calendarDirty || calendarBusy}>Delete</button></div></td>
            </tr>;
          })}
        </tbody></table></div>)}
      {listVisible && <div className="table-foot"><span>Page {detailPage} of {Math.max(1, Math.ceil(detailTotal / PAGE_SIZE))}</span><div className="locations-pagination"><button type="button" disabled={detailLoading || detailPage === 1} onClick={() => setDetailPage(p => p - 1)} aria-label="Previous detail page"><ChevronLeft size={17}/></button><button type="button" disabled={detailLoading || detailPage * PAGE_SIZE >= detailTotal} onClick={() => setDetailPage(p => p + 1)} aria-label="Next detail page"><ChevronRight size={17}/></button></div></div>}
    </section>}
    {editor && <div className="locations-backdrop"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-editor"><h2 id="schedule-editor">{editor.mode === 'create' ? 'Add schedule' : 'Edit schedule'}</h2><p>Choose an organization level if the schedule is level-specific.</p>
      <form onSubmit={saveSchedule}><label htmlFor="sch-code">Code</label><input id="sch-code" required maxLength={20} disabled={busy} value={form.code} onChange={e => setForm(f => ({...f, code: e.target.value}))}/>
        <label htmlFor="sch-name">Name</label><input id="sch-name" required maxLength={80} disabled={busy} value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))}/>
        <label htmlFor="sch-level">Organization level (optional)</label><select id="sch-level" value={form.level_id ?? ''} disabled={busy || !!levelsError} onChange={e => setForm(f => ({...f, level_id: e.target.value ? Number(e.target.value) : null}))}><option value="">All levels</option>{levels.map(l => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}</select>
        <label className="locations-checkbox"><input type="checkbox" disabled={busy} checked={form.is_active} onChange={e => setForm(f => ({...f, is_active: e.target.checked}))}/> Active</label>
        {error && <p className="locations-form-error" role="alert">{error}</p>}
        <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={busy} onClick={() => {setEditor(null);setError('');}}>Cancel</Button><Button variant="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save schedule'}</Button></div>
      </form></section></div>}
    {detailEditor && <div className="locations-backdrop"><section className="locations-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-date-editor"><h2 id="schedule-date-editor">{detailEditor.mode === 'create' ? 'Add schedule date' : 'Edit schedule date'}</h2>
      <form onSubmit={saveDetail}><label htmlFor="sch-date">Work date</label><input id="sch-date" type="date" required disabled={busy} value={detailForm.work_date} onChange={e => setDetailForm(f => ({...f, work_date: e.target.value}))}/>
        <label htmlFor="sch-worktime">Worktime</label><select id="sch-worktime" required disabled={busy || !!worktimesError} value={detailForm.worktime_id || ''} onChange={e => setDetailForm(f => ({...f, worktime_id: Number(e.target.value)}))}><option value="">Select worktime</option>{worktimes.map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}</select>
        {detailError && <p className="locations-form-error" role="alert">{detailError}</p>}
        <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={busy} onClick={() => {setDetailEditor(null);setDetailError('');}}>Cancel</Button><Button variant="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save date'}</Button></div>
      </form></section></div>}
    {confirmDelete && <div className="locations-backdrop"><section className="locations-dialog" role="alertdialog" aria-modal="true" aria-labelledby="schedule-delete"><h2 id="schedule-delete">Delete schedule?</h2><p>Delete {confirmDelete.name} ({confirmDelete.code})? This is allowed only if it has no assigned dates/worktimes or employees.</p>
      <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={busy} onClick={() => setConfirmDelete(null)}>Cancel</Button><Button variant="primary" type="button" disabled={busy} onClick={removeSchedule}>{busy ? 'Deleting…' : 'Confirm delete'}</Button></div></section></div>}
    {rotationOpen && selected && <WeeklyRotationPanel session={session} schedule={selected} worktimes={worktimes} onUnauthorized={onUnauthorized} onClose={() => setRotationOpen(false)} onApplied={count => { setRotationOpen(false); setNotice(`Weekly rotation applied: ${count} dates created.`); setDetailPage(1); refreshDetails(); setCalendarReload(n => n + 1); }}/>}
    {bulkOpen && selected && <div className="locations-backdrop"><section className="locations-dialog schedule-bulk-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-bulk-title">
      <h2 id="schedule-bulk-title">Bulk Worktime Assignment</h2>
      <p>{selected.name} · Assign up to 31 calendar days. Existing dates are always preserved.</p>
      <form onSubmit={previewBulk}>
        <div className="schedule-bulk-two"><div><label htmlFor="bulk-from">From date</label><input id="bulk-from" type="date" required disabled={busy || bulkLoading} value={bulkForm.from} onChange={e => { setBulkForm(f => ({ ...f, from: e.target.value })); setBulkPreview(null); }}/></div>
          <div><label htmlFor="bulk-to">To date</label><input id="bulk-to" type="date" required disabled={busy || bulkLoading} value={bulkForm.to} onChange={e => { setBulkForm(f => ({ ...f, to: e.target.value })); setBulkPreview(null); }}/></div></div>
        <label htmlFor="bulk-worktime">Worktime</label><select id="bulk-worktime" required disabled={busy || bulkLoading} value={bulkForm.worktime_id || ''} onChange={e => { setBulkForm(f => ({ ...f, worktime_id: Number(e.target.value) })); setBulkPreview(null); }}><option value="">Select worktime</option>{worktimes.map(w => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}</select>
        <label>Apply on days</label><div className="schedule-bulk-weekdays">{weekNames.map((name, day) => <label key={name}><input type="checkbox" disabled={busy || bulkLoading} checked={bulkForm.weekdays.includes(day)} onChange={e => { setBulkForm(f => ({ ...f, weekdays: e.target.checked ? [...f.weekdays, day] : f.weekdays.filter(d => d !== day) })); setBulkPreview(null); }}/>{name}</label>)}</div>
        <label className="locations-checkbox"><input type="checkbox" disabled={busy || bulkLoading} checked={bulkForm.skipHolidays} onChange={e => { setBulkForm(f => ({ ...f, skipHolidays: e.target.checked })); setBulkPreview(null); }}/> Skip holidays (recommended)</label>
        {!bulkForm.skipHolidays && <p className="schedule-bulk-warning">Holiday dates can be assigned. Check them carefully before confirming.</p>}
        {bulkPreview && <div className="schedule-bulk-preview" role="status"><strong>Review before saving</strong><p>{bulkPreview.dates.length} selected dates · {bulkPreview.toCreate.length} to add · {bulkPreview.existing.length} already exist (skip) · {bulkForm.skipHolidays ? `${bulkPreview.holidays.length} holidays (skip)` : `${bulkPreview.holidays.length} holidays included`}</p>
          <p>{bulkPreview.toCreate.length ? `New dates: ${bulkPreview.toCreate.join(', ')}` : 'No new dates to create.'}</p>
          <p className="schedule-bulk-warning">This uses individual API requests, not an atomic batch. If a request fails, previously saved dates remain. A failure report will show how many succeeded.</p>
        </div>}
        {bulkError && <p className="locations-form-error" role="alert">{bulkError}</p>}
        <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={busy || bulkLoading} onClick={() => {setBulkOpen(false);setBulkPreview(null);setBulkError('');}}>Cancel</Button>
          <Button variant="filter" type="submit" disabled={busy || bulkLoading}>{bulkLoading && !busy ? 'Checking…' : 'Review dates'}</Button>
          {bulkPreview && <Button variant="primary" type="button" disabled={busy || bulkLoading || bulkPreview.toCreate.length === 0} onClick={applyBulk}>{busy ? 'Saving…' : `Confirm ${bulkPreview.toCreate.length} dates`}</Button>}
        </div>
      </form></section></div>}
    {copyFrom && <div className="locations-backdrop"><section className="locations-dialog" role="alertdialog" aria-modal="true" aria-labelledby="schedule-copy-next"><h2 id="schedule-copy-next">Copy worktime to next day?</h2>
      <p>{copyFrom.work_date} → {nextDate(copyFrom.work_date)}. The worktime assignment will be copied; the original date remains unchanged.</p>
      {holidayByDate.get(nextDate(copyFrom.work_date)) && <p className="schedule-holiday-label">Warning: {nextDate(copyFrom.work_date)} is {holidayByDate.get(nextDate(copyFrom.work_date))?.name}. Working on a holiday requires confirmation.</p>}
      <p>Existing date assignments are not overwritten; the backend will reject duplicates.</p>
      <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={busy} onClick={() => setCopyFrom(null)}>Cancel</Button><Button variant="primary" type="button" disabled={busy || holidaysLoading || !!holidaysError} onClick={copyNextDay}>{busy ? 'Copying…' : 'Confirm copy'}</Button></div></section></div>}
    {detailDelete && <div className="locations-backdrop"><section className="locations-dialog" role="alertdialog" aria-modal="true" aria-labelledby="schedule-date-delete"><h2 id="schedule-date-delete">Delete schedule date?</h2><p>Remove {detailDelete.work_date} from this schedule?</p>
      <div className="locations-dialog-actions"><Button variant="filter" type="button" disabled={busy} onClick={() => setDetailDelete(null)}>Cancel</Button><Button variant="primary" type="button" disabled={busy} onClick={removeDetail}>{busy ? 'Deleting…' : 'Confirm delete'}</Button></div></section></div>}
  </div>;
}
