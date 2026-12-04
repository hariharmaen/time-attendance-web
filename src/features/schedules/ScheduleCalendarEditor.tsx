import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarDays, ChevronLeft, ChevronRight, Copy, RefreshCw, Repeat, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { AuthSession } from '../auth/auth';
import type { Worktime } from '../worktimes/worktimes';
import { holidaysApi, type Holiday } from './holidays';
import { schedulesApi, type Schedule, type ScheduleDetail } from './schedules';
import {
  applyDraftEdits, byDate, copyWeekEdits, effectiveWorktime, shiftMonth, stagedChanges, staleDates, weeksInMonth,
  type CalendarChange, type Draft,
} from './calendarLogic';
import './scheduleCalendar.css';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const todayMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};
function errorText(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied. Schedule detail permissions are required.';
    if (reason.status === 404) return 'Schedule or date not found. Refresh the calendar.';
    if (reason.status === 409) return 'A date was changed by another request. Refresh and review again.';
    if (reason.status === 401) return 'Session expired.';
    return reason.message;
  }
  return reason instanceof Error ? reason.message : 'Unable to load or save the calendar.';
}
async function fetchAll(session: AuthSession, scheduleId: number, signal?: AbortSignal): Promise<ScheduleDetail[]> {
  const items: ScheduleDetail[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= 100; page++) {
    const result = await schedulesApi.listDetails(session, scheduleId, page, signal);
    for (const item of result.data) {
      if (item.schedule_id !== scheduleId || seen.has(item.work_date)) throw new Error('Duplicate or unexpected schedule date from server.');
      seen.add(item.work_date);
      items.push(item);
    }
    if (page * result.meta.limit >= result.meta.total) return items;
    if (!result.data.length) throw new Error('Schedule pagination stopped unexpectedly.');
  }
  throw new Error('Schedule is too large for the calendar editor. Use List View.');
}
type Review = { changes: CalendarChange[]; signature: string };
const signatureOf = (draft: Draft): string => JSON.stringify(Object.entries(draft).sort(([a], [b]) => a.localeCompare(b)));

export function ScheduleCalendarEditor({ session, schedule, worktimes, onUnauthorized, onSaved, onDirtyChange, onBusyChange, refreshToken }: {
  session: AuthSession;
  schedule: Schedule;
  worktimes: Worktime[];
  onUnauthorized: () => void;
  onSaved: (count: number) => void;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
  refreshToken: number;
}) {
  const [month, setMonth] = useState(todayMonth);
  const [details, setDetails] = useState<ScheduleDetail[]>([]);
  const [holidayRows, setHolidayRows] = useState<Holiday[]>([]);
  const [holidayWarning, setHolidayWarning] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [brush, setBrush] = useState('');
  const [multiSelect, setMultiSelect] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>({});
  const [review, setReview] = useState<Review | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [checking, setChecking] = useState(false);
  const [reconcileBlocked, setReconcileBlocked] = useState(false);
  const baseline = useMemo(() => byDate(details), [details]);
  const weeks = useMemo(() => weeksInMonth(month), [month]);
  const currentChanges = useMemo(() => stagedChanges(baseline, draft), [baseline, draft]);
  const holidayMap = useMemo(() => new Map(holidayRows.map(h => [h.holiday_date, h])), [holidayRows]);
  const worktimeMap = useMemo(() => new Map(worktimes.map(w => [w.id, w])), [worktimes]);
  const pending = currentChanges.length;
  const locked = loading || saving || checking || reconcileBlocked;
  const currentSignature = signatureOf(draft);

  useEffect(() => { onDirtyChange(pending > 0); }, [pending > 0, onDirtyChange]);
  useEffect(() => { onBusyChange(saving || checking); }, [saving, checking, onBusyChange]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    fetchAll(session, schedule.id, controller.signal).then(rows => {
      if (!controller.signal.aborted) { setDetails(rows); setDraft({}); setReview(null); setSelected([]); }
    }).catch(reason => { if (!controller.signal.aborted) {
      if (reason instanceof ApiError && reason.status === 401) onUnauthorized();
      else setError(errorText(reason));
    }}).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, schedule.id, onUnauthorized, refreshToken]);
  useEffect(() => {
    const controller = new AbortController();
    const first = `${month}-01`;
    const next = `${shiftMonth(month, 1)}-01`;
    holidaysApi.listRange(session, first, next, controller.signal).then(items => {
      if (!controller.signal.aborted) { setHolidayRows(items); setHolidayWarning(''); }
    }).catch(reason => { if (!controller.signal.aborted) {
      setHolidayRows([]);
      if (reason instanceof ApiError && reason.status === 401) onUnauthorized();
      else setHolidayWarning('Holiday calendar markers unavailable. Worktime editing is still available.');
    }});
    return () => controller.abort();
  }, [session, month, onUnauthorized]);

  function stage(edits: Array<{ date: string; worktimeId: number | null }>) {
    if (locked) return;
    try {
      if (edits.some(edit => !worktimeMap.has(edit.worktimeId ?? -1) && edit.worktimeId !== null)) {
        throw new Error('Select an available worktime.');
      }
      const next = applyDraftEdits(baseline, draft, edits);
      setDraft(next); setReview(null); setConfirmReplace(false); setError(''); setNotice('');
    } catch (reason) { setError(errorText(reason)); }
  }
  function chosenWorktime(): number | null | undefined {
    if (!brush) { setError('Choose a Worktime or Clear assignment before editing.'); return undefined; }
    if (brush === 'clear') return null;
    const id = Number(brush);
    if (!Number.isSafeInteger(id) || !worktimeMap.has(id)) { setError('Select an available worktime.'); return undefined; }
    return id;
  }
  function selectDay(date: string) {
    if (locked || !date.startsWith(`${month}-`)) return;
    if (multiSelect) { setSelected(old => old.includes(date) ? old.filter(d => d !== date) : [...old, date]); return; }
    const id = chosenWorktime();
    if (id !== undefined) stage([{ date, worktimeId: id }]);
  }
  function applySelection() {
    const id = chosenWorktime();
    if (id === undefined || !selected.length) return;
    stage(selected.map(date => ({ date, worktimeId: id })));
    setSelected([]);
  }
  function copyPrevious(weekIndex: number) {
    if (weekIndex === 0) return;
    stage(copyWeekEdits(weeks[weekIndex - 1], weeks[weekIndex], month, baseline, draft));
  }
  function repeatWeek(weekIndex: number) {
    const edits = weeks.slice(weekIndex + 1).flatMap(week => copyWeekEdits(weeks[weekIndex], week, month, baseline, draft));
    if (!edits.length) { setError('No assigned Worktimes to repeat in the remaining days of this month.'); return; }
    stage(edits);
  }
  function discardDraft() { if (locked) return; setDraft({}); setReview(null); setSelected([]); setConfirmReplace(false); setError(''); setNotice('Draft discarded. No changes were saved.'); }
  async function reviewChanges() {
    if (locked || !currentChanges.length) return;
    setChecking(true); setError(''); setReview(null); setConfirmReplace(false);
    try {
      const fresh = byDate(await fetchAll(session, schedule.id));
      const conflicts = staleDates(currentChanges, fresh);
      if (conflicts.length) throw new Error(`Dates changed on the server (${conflicts.slice(0, 5).join(', ')}). Discard your draft and refresh before retrying.`);
      setReview({ changes: currentChanges, signature: currentSignature });
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) onUnauthorized();
      else setError(errorText(reason));
    } finally { setChecking(false); }
  }
  async function saveChanges() {
    if (locked || !review || !review.changes.length || review.signature !== currentSignature) return;
    if (review.changes.some(c => c.kind !== 'create') && !confirmReplace) return;
    setSaving(true); setError(''); setNotice('');
    let applied = 0;
    let failure: unknown = null;
    try {
      const fresh = byDate(await fetchAll(session, schedule.id));
      const conflicts = staleDates(review.changes, fresh);
      if (conflicts.length) {
        setReview(null); setSaving(false);
        setError(`Save blocked: dates changed on the server (${conflicts.slice(0, 5).join(', ')}). Discard and refresh first.`);
        return;
      }
      for (const change of review.changes) {
        try {
          if (change.kind === 'create' && change.after !== null) {
            await schedulesApi.createDetail(session, schedule.id, { work_date: change.date, worktime_id: change.after });
          } else if (change.kind === 'update' && change.before && change.after !== null) {
            await schedulesApi.updateDetail(session, schedule.id, change.before.id, { work_date: change.date, worktime_id: change.after });
          } else if (change.kind === 'delete' && change.before) {
            await schedulesApi.removeDetail(session, schedule.id, change.before.id);
          } else throw new Error('Invalid change plan.');
          applied++;
        } catch (reason) { failure = reason; break; }
      }
    } catch (reason) { failure = reason; }
    // Never auto-resubmit after a failed or ambiguous request: reconcile from the server.
    setDraft({}); setReview(null); setConfirmReplace(false); setSelected([]);
    let reconciliationFailed = false;
    try { setDetails(await fetchAll(session, schedule.id)); }
    catch (reason) { reconciliationFailed = true; setReconcileBlocked(true); setError('Unable to reconcile after save; reload this page before making further edits. ' + errorText(reason)); }
    if (failure && !reconciliationFailed) {
      if (failure instanceof ApiError && failure.status === 401) onUnauthorized();
      else setError(`${applied} date(s) confirmed saved before stopping. A later request failed or had an unknown result: ${errorText(failure)} Do not retry automatically; refresh and review the calendar.`);
    } else if (!reconciliationFailed) {
      setNotice(`${applied} schedule date(s) saved successfully.`);
    }
    if (applied > 0) onSaved(applied);
    setSaving(false);
  }
  const monthLabel = new Date(`${month}-01T00:00:00Z`).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const creates = currentChanges.filter(c => c.kind === 'create').length;
  const updates = currentChanges.filter(c => c.kind === 'update').length;
  const deletes = currentChanges.filter(c => c.kind === 'delete').length;
  const needsConfirmation = review?.changes.some(c => c.kind !== 'create') ?? false;
  return <section className="ta-calendar" aria-label={`Schedule calendar ${monthLabel}`}>
    <div className="ta-calendar-top">
      <div><div className="ta-calendar-eyebrow"><CalendarDays size={15}/> SCHEDULE CALENDAR</div><h3>{monthLabel}</h3><p>Choose a Worktime, then click a date. Changes remain a draft until you review and save.</p></div>
      <div className="ta-calendar-navigation">
        <button type="button" aria-label="Previous month" onClick={() => { setMonth(m => shiftMonth(m, -1)); setSelected([]); }} disabled={locked}><ChevronLeft size={17}/></button>
        <button type="button" onClick={() => { setMonth(todayMonth()); setSelected([]); }} disabled={locked}>Today</button>
        <button type="button" aria-label="Next month" onClick={() => { setMonth(m => shiftMonth(m, 1)); setSelected([]); }} disabled={locked}><ChevronRight size={17}/></button>
      </div>
    </div>
    <div className="ta-calendar-toolbar">
      <label className="ta-calendar-picker">Worktime for selected dates
        <select value={brush} disabled={locked || !worktimes.length} onChange={e => setBrush(e.target.value)} aria-label="Choose Worktime to paint calendar dates">
          <option value="">Choose Worktime…</option>
          {worktimes.map(w => <option key={w.id} value={w.id}>{w.code} — {w.name}{w.is_holiday ? ' (OFF / Holiday)' : ''}</option>)}
          <option value="clear">Clear assignment (delete date)</option>
        </select>
      </label>
      <label className="ta-calendar-multiselect"><input type="checkbox" checked={multiSelect} disabled={locked} onChange={e => { setMultiSelect(e.target.checked); setSelected([]); }}/> Select multiple dates</label>
      {multiSelect && <><Button variant="filter" type="button" disabled={locked || !selected.length} onClick={applySelection}>Apply to {selected.length} selected</Button><button type="button" className="ta-calendar-text" onClick={() => setSelected([])} disabled={locked || !selected.length}>Clear selection</button></>}
      <Button variant="filter" type="button" onClick={() => { if (pending) { setError('Discard pending edits before refreshing.'); return; } setLoading(true); fetchAll(session, schedule.id).then(rows => { setDetails(rows); setError(''); setNotice('Calendar refreshed.'); }).catch(reason => { if (reason instanceof ApiError && reason.status === 401) onUnauthorized(); else setError(errorText(reason)); }).finally(() => setLoading(false)); }} disabled={locked} title="Reload schedules from server"><RefreshCw size={14}/> Refresh</Button>
    </div>
    <div className="ta-calendar-legend"><span><i className="ta-cal-legend-working"/> Working</span><span><i className="ta-cal-legend-off"/> OFF / Holiday</span><span><i className="ta-cal-legend-empty"/> Unassigned</span><span><i className="ta-cal-legend-draft"/> Pending edit</span></div>
    {holidayWarning && <p className="ta-calendar-holiday-warning" role="status">{holidayWarning}</p>}
    {loading && <div className="ta-calendar-loading" role="status">Loading calendar dates…</div>}
    {!loading && <div className="ta-calendar-month" aria-label={`${monthLabel} worktime grid`}>
      <div className="ta-calendar-weekdays">{weekdays.map(day => <div key={day}>{day}</div>)}</div>
      {weeks.map((week, weekIndex) => <div className="ta-calendar-week" key={week[0]}>
        <div className="ta-calendar-week-grid">{week.map(date => {
          const inMonth = date.startsWith(`${month}-`);
          const id = effectiveWorktime(date, baseline, draft);
          const worktime = id !== null ? worktimeMap.get(id) : undefined;
          const holiday = holidayMap.get(date);
          const changed = Object.prototype.hasOwnProperty.call(draft, date);
          const isSelected = selected.includes(date);
          return <button type="button" key={date} disabled={locked || !inMonth} onClick={() => selectDay(date)}
            className={`ta-calendar-day${!inMonth ? ' ta-cal-outside' : ''}${worktime?.is_holiday ? ' ta-cal-off' : worktime ? ' ta-cal-working' : ' ta-cal-unassigned'}${changed ? ' ta-cal-dirty' : ''}${isSelected ? ' ta-cal-selected' : ''}`}
            aria-label={`${date}, ${worktime?.name ?? 'Unassigned'}${changed ? ', pending change' : ''}${holiday ? `, ${holiday.name}` : ''}`} aria-pressed={isSelected}
            title={inMonth ? `${date}: ${worktime ? `${worktime.code} — ${worktime.name}` : 'Unassigned'}${holiday ? ` • ${holiday.name}` : ''}` : undefined}>
            {inMonth && <><span className="ta-cal-day-number">{Number(date.slice(-2))}{changed && <span className="ta-cal-dot" aria-hidden="true"/>}</span>
              <span className="ta-cal-day-code">{worktime?.is_holiday ? 'OFF' : worktime?.code ?? '+'}</span>
              {worktime && <span className="ta-cal-day-time">{worktime.is_holiday ? 'Rest day' : `${worktime.begin_time.slice(0, 5)}–${worktime.end_time.slice(0, 5)}`}</span>}
              {holiday && <span className="ta-cal-holiday" title={holiday.name}>Holiday</span>}
            </>}
          </button>;
        })}</div>
        <div className="ta-calendar-week-actions">
          <span>Week {weekIndex + 1}</span>
          {weekIndex > 0 && <button type="button" disabled={locked} onClick={() => copyPrevious(weekIndex)} title="Copy assigned Worktimes from the preceding week to this week"><Copy size={12}/> Copy previous</button>}
          {weekIndex < weeks.length - 1 && <button type="button" disabled={locked} onClick={() => repeatWeek(weekIndex)} title="Repeat this week's assigned Worktimes across the remaining weeks in the current month"><Repeat size={12}/> Repeat onward</button>}
        </div>
      </div>)}
    </div>}
    <div className="ta-calendar-footer">
      <div><strong>{pending} pending</strong><span>{creates} new · {updates} replacements · {deletes} removals</span></div>
      <div className="ta-cal-footer-actions">
        <Button variant="filter" type="button" onClick={discardDraft} disabled={locked || !pending}><Trash2 size={14}/> Discard draft</Button>
        <Button variant="primary" type="button" disabled={locked || !pending} onClick={reviewChanges}>{checking ? 'Checking…' : 'Review changes'}</Button>
      </div>
    </div>
    {notice && <div className="ta-calendar-message ta-cal-success" role="status">{notice}</div>}
    {error && <div className="ta-calendar-message ta-cal-error" role="alert"><AlertCircle size={16}/>{error}</div>}
    {review && review.signature === currentSignature && <div className="ta-calendar-review" role="region" aria-label="Calendar change preview">
      <strong>Review before saving</strong>
      <p>{review.changes.length} dates: {review.changes.filter(c => c.kind === 'create').length} new, {review.changes.filter(c => c.kind === 'update').length} replace, {review.changes.filter(c => c.kind === 'delete').length} remove.</p>
      <div className="ta-calendar-review-list">{review.changes.map(change => <div key={change.date}>
        <b>{change.date}</b><span>{change.kind === 'create' ? 'New' : change.kind === 'update' ? 'Replace' : 'Remove'}</span>
        <span>{change.before ? worktimeMap.get(change.before.worktime_id)?.code ?? `#${change.before.worktime_id}` : 'Unassigned'} → {change.after === null ? 'Unassigned' : worktimeMap.get(change.after)?.code ?? `#${change.after}`}</span>
      </div>)}</div>
      {needsConfirmation && <label className="ta-cal-confirm"><input type="checkbox" checked={confirmReplace} onChange={e => setConfirmReplace(e.target.checked)} disabled={saving}/> I confirm existing schedule dates may be replaced or removed.</label>}
      <p className="ta-cal-safety-note">Save uses individual API calls, not an atomic batch. If any request fails, earlier successful changes remain. The calendar will be reconciled; it will never retry automatically.</p>
      <div className="ta-cal-footer-actions"><Button variant="filter" type="button" disabled={saving} onClick={() => { setReview(null); setConfirmReplace(false); }}>Back to edit</Button>
        <Button variant="primary" type="button" disabled={saving || (needsConfirmation && !confirmReplace)} onClick={saveChanges}>{saving ? 'Saving…' : `Confirm save (${review.changes.length})`}</Button></div>
    </div>}
  </section>;
}
