import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export type ExceptionStatus = 'open' | 'acknowledged' | 'resolved' | 'ignored';
export type ExceptionType = 'unauthorized_device' | 'shift_mismatch' | 'missing_punch' | 'duplicate_punch' | 'out_of_schedule' | 'other';
export type ResolutionType = 'manual_approve' | 'manual_correct' | 'reject' | 'link_swap';
export interface AttendanceException {
  id: number;
  employee_id: number | null;
  emp_code: string | null;
  employee_name: string | null;
  work_date: string | null;
  raw_punch_id: number | null;
  attendance_id: number | null;
  device_id: number | null;
  exception_type: ExceptionType;
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string | null;
  status: ExceptionStatus;
  resolution_type: ResolutionType | 'ignore' | null;
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_by_name: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string | null;
}
export interface ExceptionFilters { status?: ExceptionStatus; exception_type?: ExceptionType; work_date?: string; employee_code?: string; }
export interface ExceptionList { data: AttendanceException[]; meta: { page: number; limit: number; total: number }; }
export interface ExceptionOne { data: AttendanceException; }
function validRow(x: AttendanceException): boolean {
  return !!x && Number.isSafeInteger(x.id) && x.id > 0 && typeof x.title === 'string' &&
    ['open','acknowledged','resolved','ignored'].includes(x.status) &&
    ['low','medium','high'].includes(x.severity);
}
function unwrap(result: ExceptionOne): AttendanceException {
  if (!result || !validRow(result.data)) throw new ApiError('invalid-response', 'Invalid exception response.');
  return result.data;
}
export const exceptionsApi = {
  async list(session: AuthSession, page: number, filters: ExceptionFilters, signal?: AbortSignal): Promise<ExceptionList> {
    const query = new URLSearchParams({ page: String(page), limit: '20' });
    if (filters.status) query.set('status', filters.status);
    if (filters.exception_type) query.set('exception_type', filters.exception_type);
    if (filters.work_date) query.set('work_date', filters.work_date);
    if (filters.employee_code) query.set('employee_code', filters.employee_code);
    const response = await apiRequest<ExceptionList>('/api/v1/attendance-exceptions', {
      headers: authorizationHeader(session), query, signal,
    });
    if (!response || !Array.isArray(response.data) || !response.meta ||
      !Number.isSafeInteger(response.meta.total) || response.meta.total < 0 ||
      !Number.isSafeInteger(response.meta.limit) || response.meta.limit < 1 ||
      !response.data.every(validRow)) throw new ApiError('invalid-response', 'Invalid exceptions list response.');
    return response;
  },
  async detail(session: AuthSession, id: number, signal?: AbortSignal): Promise<AttendanceException> {
    return unwrap(await apiRequest<ExceptionOne>(`/api/v1/attendance-exceptions/${id}`, {
      headers: authorizationHeader(session), signal,
    }));
  },
  async acknowledge(session: AuthSession, id: number): Promise<AttendanceException> {
    return unwrap(await apiRequest<ExceptionOne>(`/api/v1/attendance-exceptions/${id}/acknowledge`, {
      method: 'POST', headers: authorizationHeader(session),
    }));
  },
  async resolve(session: AuthSession, id: number, resolution_type: ResolutionType, resolution_note: string | null): Promise<AttendanceException> {
    return unwrap(await apiRequest<ExceptionOne>(`/api/v1/attendance-exceptions/${id}/resolve`, {
      method: 'POST', headers: authorizationHeader(session), body: { resolution_type, resolution_note },
    }));
  },
  async ignore(session: AuthSession, id: number, resolution_note: string | null): Promise<AttendanceException> {
    return unwrap(await apiRequest<ExceptionOne>(`/api/v1/attendance-exceptions/${id}/ignore`, {
      method: 'POST', headers: authorizationHeader(session), body: { resolution_note },
    }));
  },
};
