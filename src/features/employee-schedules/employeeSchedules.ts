import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface EmployeeSchedule {
  id: number;
  employee_id: number;
  schedule_id: number;
  effective_from: string;
  effective_to: string | null;
  created_at: string;
}
export type EmployeeSchedulePayload = Pick<EmployeeSchedule, 'employee_id'|'schedule_id'|'effective_from'|'effective_to'>;
export interface AssignmentFilters { level_id?: number; employee_id?: number; schedule_id?: number; active_on?: string }
export interface AssignmentPage { data: EmployeeSchedule[]; meta: { page: number; limit: number; total: number } }
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
function validRow(row: EmployeeSchedule): boolean {
  return !!row && Number.isSafeInteger(row.id) && row.id > 0 &&
    Number.isSafeInteger(row.employee_id) && row.employee_id > 0 &&
    Number.isSafeInteger(row.schedule_id) && row.schedule_id > 0 &&
    datePattern.test(row.effective_from) &&
    (row.effective_to === null || datePattern.test(row.effective_to)) &&
    typeof row.created_at === 'string';
}
function query(page: number, filters: AssignmentFilters): URLSearchParams {
  const q = new URLSearchParams({ page: String(page), limit: '20' });
  if (filters.level_id) q.set('level_id', String(filters.level_id));
  if (filters.employee_id) q.set('employee_id', String(filters.employee_id));
  if (filters.schedule_id) q.set('schedule_id', String(filters.schedule_id));
  if (filters.active_on) q.set('active_on', filters.active_on);
  return q;
}
function one(value: {data: EmployeeSchedule}): EmployeeSchedule {
  if (!value?.data || !validRow(value.data)) throw new ApiError('invalid-response', 'Unexpected assignment response.');
  return value.data;
}
export const employeeSchedulesApi = {
  async list(session: AuthSession, page: number, filters: AssignmentFilters, signal?: AbortSignal): Promise<AssignmentPage> {
    const result = await apiRequest<AssignmentPage>('/api/v1/employee-schedules', {
      headers: authorizationHeader(session), query: query(page, filters), signal,
    });
    if (!result || !Array.isArray(result.data) || !result.meta || result.meta.page !== page ||
      !Number.isSafeInteger(result.meta.total) || result.meta.total < 0 ||
      !Number.isSafeInteger(result.meta.limit) || result.meta.limit < 1 ||
      result.data.length > result.meta.limit || !result.data.every(validRow)) {
      throw new ApiError('invalid-response', 'Unexpected assignment list response.');
    }
    return result;
  },
  async create(session: AuthSession, payload: EmployeeSchedulePayload): Promise<EmployeeSchedule> {
    return one(await apiRequest<{data: EmployeeSchedule}>('/api/v1/employee-schedules', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    }));
  },
  async update(session: AuthSession, id: number, payload: EmployeeSchedulePayload): Promise<EmployeeSchedule> {
    return one(await apiRequest<{data: EmployeeSchedule}>(`/api/v1/employee-schedules/${id}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    }));
  },
  async remove(session: AuthSession, id: number): Promise<void> {
    await apiRequest<void>(`/api/v1/employee-schedules/${id}`, {
      method: 'DELETE', headers: authorizationHeader(session),
    });
  },
};


export interface BulkAssignmentPayload {
  level_id: number;
  all_in_level: boolean;
  employee_ids: number[];
  schedule_id: number;
  effective_from: string;
  effective_to: string | null;
  expected_selection_hash?: string;
}
export interface BulkAssignmentPreview {
  employee_count: number;
  selection_hash: string;
  conflict_count: number;
  conflict_employee_ids: number[];
  can_apply: boolean;
}
export const bulkAssignmentsApi = {
  async preview(session: AuthSession, payload: BulkAssignmentPayload): Promise<BulkAssignmentPreview> {
    const result=await apiRequest<{data:BulkAssignmentPreview}>('/api/v1/employee-schedules/bulk/preview',{
      method:'POST',headers:authorizationHeader(session),body:payload,
    });
    if(!result?.data || !Number.isSafeInteger(result.data.employee_count) || typeof result.data.selection_hash!=='string')
      throw new ApiError('invalid-response','Unexpected bulk preview response.');
    return result.data;
  },
  async apply(session: AuthSession, payload: BulkAssignmentPayload): Promise<{created_count:number;employee_count:number}> {
    const result=await apiRequest<{data:{created_count:number;employee_count:number}}>('/api/v1/employee-schedules/bulk/apply',{
      method:'POST',headers:authorizationHeader(session),body:payload,
    });
    if(!result?.data || !Number.isSafeInteger(result.data.created_count))
      throw new ApiError('invalid-response','Unexpected bulk apply response.');
    return result.data;
  },
};
