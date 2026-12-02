import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';
import type { Paged, RequestStatus } from './employeeReasons';

export interface EmployeeReasonPeriod {
  id: number;
  request_key: string;
  employee_id: number;
  reason_code: string;
  start_date: string;
  end_date: string;
  calendar_days: number;
  reference_no: string | null;
  remark: string | null;
  status: RequestStatus;
  created_by: string | null;
  created_by_name?: string | null;
  created_at: string;
  reviewed_by: string | null;
  reviewed_by_name?: string | null;
  reviewed_at: string | null;
}
export interface EmployeeReasonPeriodCreate {
  request_key: string;
  employee_id: number;
  reason_code: string;
  start_date: string;
  end_date: string;
  reference_no: string | null;
  remark: string | null;
}
const isPeriod = (p: EmployeeReasonPeriod): boolean => !!p && Number.isSafeInteger(p.id) && p.id > 0 &&
  Number.isSafeInteger(p.employee_id) && p.employee_id > 0 && typeof p.reason_code === 'string' &&
  typeof p.start_date === 'string' && typeof p.end_date === 'string' &&
  Number.isSafeInteger(p.calendar_days) && p.calendar_days > 0 &&
  ['pending', 'approved', 'rejected'].includes(p.status);
export const employeeReasonPeriodsApi = {
  async list(session: AuthSession, page: number, status?: RequestStatus | '', signal?: AbortSignal): Promise<Paged<EmployeeReasonPeriod>> {
    const query = new URLSearchParams({ page: String(page), limit: '20' });
    if (status) query.set('status', status);
    const response = await apiRequest<Paged<EmployeeReasonPeriod>>('/api/v1/employee-reason-periods', {
      headers: authorizationHeader(session), query, signal,
    });
    if (!response || !Array.isArray(response.data) || !response.data.every(isPeriod) || !response.meta ||
      response.meta.page !== page || !Number.isSafeInteger(response.meta.total) ||
      !Number.isSafeInteger(response.meta.limit)) {
      throw new ApiError('invalid-response', 'Invalid period requests list.');
    }
    return response;
  },
  async get(session: AuthSession, id: number): Promise<EmployeeReasonPeriod> {
    const response = await apiRequest<{ data: EmployeeReasonPeriod }>(`/api/v1/employee-reason-periods/${id}`, {
      headers: authorizationHeader(session),
    });
    if (!isPeriod(response?.data)) throw new ApiError('invalid-response', 'Invalid period request.');
    return response.data;
  },
  async transition(session: AuthSession, id: number, action: 'approve' | 'reject'): Promise<EmployeeReasonPeriod> {
    const response = await apiRequest<{ data: EmployeeReasonPeriod }>(`/api/v1/employee-reason-periods/${id}/${action}`, {
      method: 'POST', headers: authorizationHeader(session),
    });
    if (!isPeriod(response?.data)) throw new ApiError('invalid-response', 'Invalid period transition response.');
    return response.data;
  },
  async create(session: AuthSession, body: EmployeeReasonPeriodCreate): Promise<EmployeeReasonPeriod> {
    const response = await apiRequest<{ data: EmployeeReasonPeriod }>('/api/v1/employee-reason-periods', {
      method: 'POST', headers: authorizationHeader(session), body,
    });
    if (!isPeriod(response?.data)) throw new ApiError('invalid-response', 'Invalid period request.');
    return response.data;
  },
};
