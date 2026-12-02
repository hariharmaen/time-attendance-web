import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';
import type { Paged, RequestStatus } from './employeeReasons';

export type UnifiedRequestType = 'single' | 'period';
export interface UnifiedEmployeeRequest {
  request_type: UnifiedRequestType;
  id: number;
  employee_id: number;
  emp_code: string;
  employee_name: string;
  reason_code: string;
  reason_name: string;
  start_date: string;
  end_date: string;
  calendar_days: number;
  status: RequestStatus;
  reference_no: string | null;
  created_at: string;
}
export interface UnifiedRequestFilters {
  request_type?: UnifiedRequestType;
  employee_code?: string;
  reason_code?: string;
  status?: RequestStatus;
  date_from?: string;
  date_to?: string;
}
const valid = (r: UnifiedEmployeeRequest) => !!r && ['single','period'].includes(r.request_type) &&
  Number.isSafeInteger(r.id) && r.id > 0 && Number.isSafeInteger(r.employee_id) && r.employee_id > 0 &&
  typeof r.emp_code === 'string' && typeof r.employee_name === 'string' &&
  typeof r.reason_code === 'string' && typeof r.reason_name === 'string' &&
  typeof r.start_date === 'string' && typeof r.end_date === 'string' &&
  Number.isSafeInteger(r.calendar_days) && r.calendar_days > 0 &&
  ['pending','approved','rejected'].includes(r.status);
export const unifiedEmployeeRequestsApi = {
  async list(session: AuthSession, page: number, filters: UnifiedRequestFilters, signal?: AbortSignal): Promise<Paged<UnifiedEmployeeRequest>> {
    const query = new URLSearchParams({page:String(page),limit:'20'});
    for (const [key,value] of Object.entries(filters)) if (value) query.set(key,value);
    const result = await apiRequest<Paged<UnifiedEmployeeRequest>>('/api/v1/employee-requests', {
      headers:authorizationHeader(session),query,signal,
    });
    if (!result || !Array.isArray(result.data) || !result.data.every(valid) || !result.meta ||
        result.meta.page !== page || result.meta.limit !== 20 ||
        !Number.isSafeInteger(result.meta.total) || result.meta.total < 0 || result.data.length > 20) {
      throw new ApiError('invalid-response','Unexpected unified employee requests response.');
    }
    return result;
  },
};
