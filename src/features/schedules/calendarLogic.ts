import type { ScheduleDetail } from './schedules';

/** All calendar arithmetic uses UTC to avoid local/DST date drift. */
export function shiftISO(day: string, offset: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) throw new Error('Invalid date.');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function shiftMonth(month: string, offset: number): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Invalid month.');
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}
export function weeksInMonth(month: string): string[][] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Invalid month.');
  const first = `${month}-01`;
  const mondayOffset = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const monday = shiftISO(first, -mondayOffset);
  const weeks: string[][] = [];
  const dayCount = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const weekCount = Math.ceil((mondayOffset + dayCount) / 7);
  for (let week = 0; week < weekCount; week++) {
    weeks.push(Array.from({ length: 7 }, (_, day) => shiftISO(monday, week * 7 + day)));
  }
  return weeks;
}
export type Draft = Record<string, number | null>;
export type CalendarChange = {
  date: string;
  before: ScheduleDetail | undefined;
  after: number | null;
  kind: 'create' | 'update' | 'delete';
};
export function byDate(details: ScheduleDetail[]): Map<string, ScheduleDetail> {
  return new Map(details.map(row => [row.work_date, row]));
}
export function effectiveWorktime(date: string, baseline: Map<string, ScheduleDetail>, draft: Draft): number | null {
  return Object.prototype.hasOwnProperty.call(draft, date) ? draft[date] : (baseline.get(date)?.worktime_id ?? null);
}
export function stagedChanges(baseline: Map<string, ScheduleDetail>, draft: Draft): CalendarChange[] {
  return Object.entries(draft).sort(([a], [b]) => a.localeCompare(b)).flatMap(([date, after]) => {
    const before = baseline.get(date);
    if ((before?.worktime_id ?? null) === after) return [];
    return [{ date, before, after, kind: after === null ? 'delete' as const : before ? 'update' as const : 'create' as const }];
  });
}
export function applyDraftEdits(
  baseline: Map<string, ScheduleDetail>, original: Draft, edits: Array<{ date: string; worktimeId: number | null }>, maxEdits = 31,
): Draft {
  const next = { ...original };
  for (const { date, worktimeId } of edits) {
    shiftISO(date, 0);
    if (worktimeId !== null && (!Number.isSafeInteger(worktimeId) || worktimeId <= 0)) throw new Error('Invalid worktime.');
    if ((baseline.get(date)?.worktime_id ?? null) === worktimeId) delete next[date];
    else next[date] = worktimeId;
  }
  if (Object.keys(next).length > maxEdits) throw new Error(`Maximum ${maxEdits} pending dates per save. Review and save first.`);
  return next;
}
export function staleDates(changes: CalendarChange[], fresh: Map<string, ScheduleDetail>): string[] {
  return changes.filter(change => {
    const now = fresh.get(change.date);
    return (now?.id ?? null) !== (change.before?.id ?? null) ||
      (now?.worktime_id ?? null) !== (change.before?.worktime_id ?? null);
  }).map(change => change.date);
}
/** Copy assigned source weekdays to corresponding later weekdays; empty source days are untouched. */
export function copyWeekEdits(
  source: string[], target: string[], month: string, baseline: Map<string, ScheduleDetail>, draft: Draft,
): Array<{ date: string; worktimeId: number | null }> {
  return target.flatMap((date, i) => {
    if (!date.startsWith(`${month}-`)) return [];
    const id = effectiveWorktime(source[i], baseline, draft);
    return id === null ? [] : [{ date, worktimeId: id }];
  });
}
