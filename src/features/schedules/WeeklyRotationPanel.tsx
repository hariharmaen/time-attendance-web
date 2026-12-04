import { useState, type FormEvent } from 'react';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui';
import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';
import type { Schedule } from './schedules';
import type { Worktime } from '../worktimes/worktimes';
import './weeklyRotation.css';

type RotationWeek = { days: Array<number | null> };
type RotationRequest = { date_from: string; date_to: string; weeks: RotationWeek[]; expected_preview_hash?: string };
type RotationDay = { work_date: string; worktime_id: number };
type RotationPreview = {
  date_count: number; planned_count: number; create_count: number; already_matched_count: number;
  conflict_count: number; conflicts: RotationDay[]; to_create: RotationDay[];
  preview_hash: string; can_apply: boolean;
};
type RotationApplied = { created_count: number; already_matched_count: number };
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const blankWeek = (): RotationWeek => ({ days: [null, null, null, null, null, null, null] });

function getError(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 403) return 'Access denied. Check schedule detail read/create permissions.';
    if (reason.status === 404) return 'Schedule not found. Close and refresh schedules.';
    if (reason.status === 409) return 'Schedule dates changed or conflict with this rotation. Review the updated plan before applying.';
    if (reason.status === 400) return reason.message || 'Check the dates, rotation weeks and worktimes.';
    return reason.message;
  }
  return reason instanceof Error ? reason.message : 'Unable to process weekly rotation.';
}

function validPreview(value: RotationPreview): boolean {
  return !!value && Number.isInteger(value.date_count) && Number.isInteger(value.planned_count) &&
    Number.isInteger(value.create_count) && Number.isInteger(value.already_matched_count) &&
    Number.isInteger(value.conflict_count) && typeof value.preview_hash === 'string' &&
    /^[0-9a-f]{64}$/.test(value.preview_hash) && Array.isArray(value.to_create) &&
    Array.isArray(value.conflicts) && typeof value.can_apply === 'boolean';
}

function checkRequest(request: RotationRequest): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(request.date_from) || !/^\d{4}-\d{2}-\d{2}$/.test(request.date_to)) {
    return 'Choose valid start and end dates.';
  }
  const from = new Date(`${request.date_from}T00:00:00Z`);
  const to = new Date(`${request.date_to}T00:00:00Z`);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) ||
      from.toISOString().slice(0, 10) !== request.date_from || to.toISOString().slice(0, 10) !== request.date_to) {
    return 'Choose valid calendar dates.';
  }
  if (from.getUTCDay() !== 1 || to.getUTCDay() !== 0) {
    return 'Start on a Monday and end on a Sunday.';
  }
  const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  if (days < 7 || days > 84 || days % 7 !== 0) return 'Choose 1–12 complete calendar weeks.';
  if (!request.weeks.some(week => week.days.some(id => id !== null))) return 'Select at least one worktime.';
  return '';
}

export function WeeklyRotationPanel({ session, schedule, worktimes, onClose, onApplied, onUnauthorized }: {
  session: AuthSession;
  schedule: Schedule;
  worktimes: Worktime[];
  onClose: () => void;
  onApplied: (count: number) => void;
  onUnauthorized: () => void;
}) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [weeks, setWeeks] = useState<RotationWeek[]>([blankWeek(), blankWeek()]);
  const [preview, setPreview] = useState<RotationPreview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showDates, setShowDates] = useState(false);
  const worktimeLabel = new Map(worktimes.map(w => [w.id, `${w.code} — ${w.name}`]));
  const request: RotationRequest = { date_from: dateFrom, date_to: dateTo, weeks };
  function invalidated() { setPreview(null); setError(''); setShowDates(false); }
  function updateWeek(weekIndex: number, dayIndex: number, raw: string) {
    invalidated();
    setWeeks(current => current.map((week, wi) => wi !== weekIndex ? week : {
      days: week.days.map((id, di) => di !== dayIndex ? id : raw === '' ? null : Number(raw)),
    }));
  }
  function addWeek() { if (weeks.length < 4) { invalidated(); setWeeks(current => [...current, blankWeek()]); } }
  function removeWeek(index: number) { if (weeks.length > 1) { invalidated(); setWeeks(current => current.filter((_, i) => i !== index)); } }
  async function previewPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    invalidated();
    const invalid = checkRequest(request);
    if (invalid) { setError(invalid); return; }
    setBusy(true);
    try {
      const response = await apiRequest<{data: RotationPreview}>(`/api/v1/schedules/${schedule.id}/rotation/preview`, {
        method: 'POST', headers: authorizationHeader(session), body: request,
      });
      if (!validPreview(response.data)) throw new Error('Unexpected rotation preview response.');
      setPreview(response.data);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setError(getError(reason));
    } finally { setBusy(false); }
  }
  async function applyPlan() {
    if (busy || !preview?.can_apply) return;
    setBusy(true); setError('');
    try {
      const response = await apiRequest<{data: RotationApplied}>(`/api/v1/schedules/${schedule.id}/rotation/apply`, {
        method: 'POST', headers: authorizationHeader(session), body: { ...request, expected_preview_hash: preview.preview_hash },
      });
      if (!Number.isInteger(response?.data?.created_count) || response.data.created_count < 0) {
        throw new Error('Unexpected apply result. Check the schedule dates before trying again.');
      }
      onApplied(response.data.created_count);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) { onUnauthorized(); return; }
      setPreview(null);
      setError(getError(reason) + ' If the request result is uncertain, refresh schedule dates before retrying.');
    } finally { setBusy(false); }
  }
  return <div className="locations-backdrop">
    <section className="locations-dialog ta-rotation-dialog" role="dialog" aria-modal="true" aria-labelledby="rotation-title">
      <h2 id="rotation-title">Weekly Rotation Planner</h2>
      <p><strong>{schedule.code} — {schedule.name}</strong>. Repeat a 1–4 week shift pattern over a finite date range. All dates use the existing Worktime catalog.</p>
      <form onSubmit={previewPlan}>
        <div className="ta-rotation-range">
          <label>Start date (Monday) <input required type="date" value={dateFrom} disabled={busy} onChange={e => { invalidated(); setDateFrom(e.target.value); }}/></label>
          <label>End date (Sunday) <input required type="date" min={dateFrom || undefined} value={dateTo} disabled={busy} onChange={e => { invalidated(); setDateTo(e.target.value); }}/></label>
        </div>
        <p className="ta-rotation-help">Up to 12 complete weeks. A blank day means no schedule detail will be created; it does not automatically mark the day as a holiday.</p>
        <div className="ta-rotation-weeks">
          {weeks.map((week, weekIndex) => <div className="ta-rotation-week" key={weekIndex}>
            <div className="ta-rotation-week-head"><strong>Rotation Week {weekIndex + 1}</strong>
              {weeks.length > 1 && <button type="button" className="ta-rotation-link" disabled={busy} onClick={() => removeWeek(weekIndex)}><Trash2 size={14}/> Remove</button>}
            </div>
            <div className="ta-rotation-days">
              {DAY_NAMES.map((day, dayIndex) => <label key={day}>
                <span>{day}</span>
                <select disabled={busy} value={week.days[dayIndex] ?? ''} onChange={e => updateWeek(weekIndex, dayIndex, e.target.value)}>
                  <option value="">Not assigned</option>
                  {worktimes.map(w => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
                </select>
              </label>)}
            </div>
          </div>)}
        </div>
        {weeks.length < 4 && <button type="button" className="ta-rotation-add" disabled={busy} onClick={addWeek}><Plus size={15}/> Add rotation week</button>}
        {preview && <div className="ta-rotation-preview" role="status">
          <strong>Preview results</strong>
          <div className="ta-rotation-totals">
            <span>{preview.date_count} calendar days</span><span>{preview.planned_count} planned shifts</span>
            <span>{preview.create_count} to create</span><span>{preview.already_matched_count} already match</span>
            <span>{preview.conflict_count} conflicts</span>
          </div>
          {preview.conflict_count > 0 && <p className="ta-rotation-alert">Existing dates have different Worktimes. This batch cannot be applied until the conflicts are resolved. Nothing will be overwritten.</p>}
          {preview.create_count === 0 && preview.conflict_count === 0 && <p>All planned dates are already assigned. No changes needed.</p>}
          {(preview.to_create.length > 0 || preview.conflicts.length > 0) && <>
            <button type="button" className="ta-rotation-link" onClick={() => setShowDates(v => !v)}>{showDates ? 'Hide date breakdown' : 'Show date breakdown'}</button>
            {showDates && <div className="ta-rotation-breakdown">
              {preview.conflicts.map(day => <div key={`conflict-${day.work_date}`}><strong>Conflict</strong> · {day.work_date} · {worktimeLabel.get(day.worktime_id) ?? `Worktime #${day.worktime_id}`}</div>)}
              {preview.to_create.map(day => <div key={`create-${day.work_date}`}><strong>New</strong> · {day.work_date} · {worktimeLabel.get(day.worktime_id) ?? `Worktime #${day.worktime_id}`}</div>)}
            </div>}
          </>}
        </div>}
        {error && <p className="locations-form-error" role="alert"><AlertCircle size={15}/>{error}</p>}
        <div className="locations-dialog-actions">
          <Button variant="filter" type="button" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button variant="filter" type="submit" disabled={busy || worktimes.length === 0}>{busy && !preview ? 'Checking…' : 'Preview rotation'}</Button>
          {preview && <Button variant="primary" type="button" disabled={busy || !preview.can_apply} onClick={applyPlan}>{busy ? 'Saving…' : `Apply ${preview.create_count} dates`}</Button>}
        </div>
      </form>
    </section>
  </div>;
}
