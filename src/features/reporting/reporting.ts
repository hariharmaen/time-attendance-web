/**
 * P7-05A — read-only reporting client.
 * Source: backend api/openapi.yaml, P6-02 reporting contract.
 * No token storage, invented endpoint, retry, or access-control decisions on the client.
 */
import { authorizationHeader, type AuthSession } from '../auth/auth';
import { ApiError, apiRequest } from '../../lib/api/client';

export type AttendanceStatus = 'present' | 'absent' | 'leave' | 'holiday' | 'incomplete' | 'invalid';
export type ExceptionStatus = 'open' | 'acknowledged' | 'resolved' | 'ignored';
export type OvertimeStatus = 'draft' | 'confirmed' | 'paid';
export type DailySort = 'work_date_asc' | 'work_date_desc' | 'employee_asc' | 'employee_desc';
export type SummarySort = 'employee_asc' | 'employee_desc' | 'location_asc' | 'location_desc';
export type ExceptionSort = 'count_desc' | 'count_asc' | 'exception_type_asc';
export type OvertimeSort = 'work_date_asc' | 'work_date_desc' | 'employee_asc' | 'actual_minutes_desc';

export interface ReportRange {
  /** Inclusive YYYY-MM-DD dates in backend APP_TIMEZONE. */
  date_from: string;
  date_to: string;
}
export interface ReportFilters extends ReportRange {
  employee_id?: number;
  location_id?: number;
  /** Employee organization level; backend R1. */
  level_id?: number;
  page?: number;
  limit?: number;
}
export interface DailyAttendanceFilters extends ReportFilters { status?: AttendanceStatus; sort?: DailySort; }
export interface EmployeeHistoryFilters extends ReportFilters {
  employee_id: number;
  status?: AttendanceStatus;
  sort?: 'work_date_asc' | 'work_date_desc';
}
export interface DateRangeSummaryFilters extends ReportFilters { status?: AttendanceStatus; sort?: SummarySort; }
export interface ExceptionSummaryFilters extends ReportFilters { status?: ExceptionStatus; sort?: ExceptionSort; }
export interface OvertimeRecapFilters extends ReportFilters { status?: OvertimeStatus; sort?: OvertimeSort; }

export interface PaginationMeta { page: number; limit: number; total: number; }
export interface ReportPage<Row, Summary> {
  data: Row[];
  summary: Summary;
  meta: PaginationMeta;
}
export interface ReportApprovedReason {
  reason_code: string;
  reason_name: string;
  time_from: string | null;
  time_to: string | null;
}
export interface DailyAttendanceRow {
  attendance_id: number;
  employee_id: number;
  emp_code: string;
  employee_name: string;
  location_id: number | null;
  location_code: string | null;
  location_name: string | null; // legacy metadata, not organization
  level_id?: number | null;
  level_code?: string | null;
  level_name?: string | null;
  work_date: string;
  worktime_id: number | null;
  schedule_begin: string | null;
  schedule_end: string | null;
  is_overnight: boolean;
  attendance_is_holiday: boolean;
  holiday_name: string | null;
  holiday_is_national: boolean | null;
  clock_in: string | null;
  clock_out: string | null;
  late_minutes: number;
  early_minutes: number;
  overtime_minutes: number;
  work_minutes: number;
  status: AttendanceStatus;
  source: 'device' | 'manual' | 'import';
  shift_match_status: 'match' | 'mismatch' | 'swap_approved' | 'unknown';
  manual_revision: number;
  approved_reasons: ReportApprovedReason[];
}
export interface AttendanceTotals {
  record_count: number;
  employee_count: number;
  present_count: number;
  absent_count: number;
  leave_count: number;
  holiday_count: number;
  incomplete_count: number;
  invalid_count: number;
  total_late_minutes: number;
  total_early_minutes: number;
  total_overtime_minutes: number;
  total_work_minutes: number;
}
export type DailyAttendanceReport = ReportPage<DailyAttendanceRow, AttendanceTotals>;
export type EmployeeHistoryReport = DailyAttendanceReport;
export interface DateRangeSummaryRow {
  employee_id: number;
  emp_code: string;
  employee_name: string;
  location_id: number | null;
  location_code: string | null;
  location_name: string | null; // legacy metadata, not organization
  level_id?: number | null;
  level_code?: string | null;
  level_name?: string | null;
  record_count: number;
  present_count: number;
  absent_count: number;
  leave_count: number;
  holiday_count: number;
  incomplete_count: number;
  invalid_count: number;
  total_late_minutes: number;
  total_early_minutes: number;
  total_overtime_minutes: number;
  total_work_minutes: number;
}
export type DateRangeSummaryReport = ReportPage<DateRangeSummaryRow, AttendanceTotals>;
export interface ExceptionSummaryRow {
  exception_type: 'unauthorized_device' | 'shift_mismatch' | 'missing_punch' | 'duplicate_punch' | 'out_of_schedule' | 'other';
  status: ExceptionStatus;
  severity: 'low' | 'medium' | 'high';
  exception_count: number;
}
export interface ExceptionTotals {
  exception_count: number;
  open_count: number;
  acknowledged_count: number;
  resolved_count: number;
  ignored_count: number;
}
export type ExceptionSummaryReport = ReportPage<ExceptionSummaryRow, ExceptionTotals>;
export interface OvertimeRecapRow {
  overtime_id: number;
  employee_id: number;
  emp_code: string;
  employee_name: string;
  location_id: number | null;
  location_code: string | null;
  location_name: string | null; // legacy metadata, not organization
  level_id?: number | null;
  level_code?: string | null;
  level_name?: string | null;
  work_date: string;
  attendance_id: number | null;
  planned_minutes: number;
  actual_minutes: number;
  cat1_minutes: number;
  cat2_minutes: number;
  cat3_minutes: number;
  cat4_minutes: number;
  cat5_minutes: number;
  is_holiday: boolean;
  meal_flag: boolean;
  reference_no: string | null;
  status: OvertimeStatus;
}
export interface OvertimeTotals {
  record_count: number;
  employee_count: number;
  draft_count: number;
  confirmed_count: number;
  paid_count: number;
  holiday_record_count: number;
  meal_flag_count: number;
  total_planned_minutes: number;
  total_actual_minutes: number;
  total_cat1_minutes: number;
  total_cat2_minutes: number;
  total_cat3_minutes: number;
  total_cat4_minutes: number;
  total_cat5_minutes: number;
}
export type OvertimeRecapReport = ReportPage<OvertimeRecapRow, OvertimeTotals>;

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
function validDate(value: string): boolean {
  if (!isoDate.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}
function validatePositiveInteger(name: string, value: number | undefined, maximum?: number): void {
  if (value === undefined) return;
  if (!Number.isSafeInteger(value) || value < 1 || (maximum !== undefined && value > maximum)) {
    throw new ApiError('configuration', `Invalid reporting filter: ${name}.`);
  }
}
/** Encode only contract-defined filter keys; never append a raw user-provided query. */
export function reportQuery(filters: ReportFilters & { status?: string; sort?: string }): URLSearchParams {
  if (!validDate(filters.date_from) || !validDate(filters.date_to) || filters.date_from > filters.date_to) {
    throw new ApiError('configuration', 'Enter a valid reporting date range.');
  }
  validatePositiveInteger('employee_id', filters.employee_id);
  validatePositiveInteger('location_id', filters.location_id);
  validatePositiveInteger('level_id', filters.level_id);
  validatePositiveInteger('page', filters.page);
  validatePositiveInteger('limit', filters.limit, 100);
  const params = new URLSearchParams();
  params.set('date_from', filters.date_from);
  params.set('date_to', filters.date_to);
  for (const key of ['employee_id', 'location_id', 'level_id', 'page', 'limit'] as const) {
    const value = filters[key];
    if (value !== undefined) params.set(key, String(value));
  }
  if (filters.status !== undefined) params.set('status', filters.status);
  if (filters.sort !== undefined) params.set('sort', filters.sort);
  return params;
}

/** Type checks are compile-time; validate the envelope at runtime before UI consumption. */
function assertPage<Row, Summary>(value: ReportPage<Row, Summary>): ReportPage<Row, Summary> {
  if (!value || !Array.isArray(value.data) || !value.summary || typeof value.summary !== 'object' ||
      !value.meta || !Number.isSafeInteger(value.meta.page) || !Number.isSafeInteger(value.meta.limit) ||
      !Number.isSafeInteger(value.meta.total) || value.meta.page < 1 || value.meta.limit < 1 ||
      value.meta.limit > 100 || value.meta.total < 0) {
    throw new ApiError('invalid-response', 'Unexpected reporting response.');
  }
  return value;
}

async function readReport<Row, Summary>(
  session: AuthSession,
  report: 'daily-attendance' | 'employee-history' | 'date-range-summary' | 'exception-summary' | 'overtime-recap',
  filters: ReportFilters & { status?: string; sort?: string },
  signal?: AbortSignal,
): Promise<ReportPage<Row, Summary>> {
  const query = reportQuery(filters);
  const headers = authorizationHeader(session);
  // Fixed report path; only contract-defined query parameters are encoded.
  const result = await apiRequest<ReportPage<Row, Summary>>(`/api/v1/reports/${report}`, {
    method: 'GET', headers, signal, query,
  });
  return assertPage(result);
}

export const reportingApi = {
  dailyAttendance: (s: AuthSession, f: DailyAttendanceFilters, signal?: AbortSignal) =>
    readReport<DailyAttendanceRow, AttendanceTotals>(s, 'daily-attendance', f, signal),
  employeeHistory: (s: AuthSession, f: EmployeeHistoryFilters, signal?: AbortSignal) => {
    validatePositiveInteger('employee_id', f.employee_id);
    if (f.employee_id === undefined) throw new ApiError('configuration', 'Employee ID is required.');
    return readReport<DailyAttendanceRow, AttendanceTotals>(s, 'employee-history', f, signal);
  },
  dateRangeSummary: (s: AuthSession, f: DateRangeSummaryFilters, signal?: AbortSignal) =>
    readReport<DateRangeSummaryRow, AttendanceTotals>(s, 'date-range-summary', f, signal),
  exceptionSummary: (s: AuthSession, f: ExceptionSummaryFilters, signal?: AbortSignal) =>
    readReport<ExceptionSummaryRow, ExceptionTotals>(s, 'exception-summary', f, signal),
  overtimeRecap: (s: AuthSession, f: OvertimeRecapFilters, signal?: AbortSignal) =>
    readReport<OvertimeRecapRow, OvertimeTotals>(s, 'overtime-recap', f, signal),
};
