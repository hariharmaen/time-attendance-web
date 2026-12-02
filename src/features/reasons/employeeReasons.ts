import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export type RequestStatus = 'pending' | 'approved' | 'rejected';
export interface EmployeeReason {
  id: number;
  employee_id: number;
  reason_code: string;
  reason_date: string;
  time_from: string | null;
  time_to: string | null;
  reference_no: string | null;
  remark: string | null;
  status: RequestStatus;
  approved_by: string | null;
  approved_by_name?: string | null;
  approved_at: string | null;
  created_at: string;
  created_by: string | null;
  created_by_name?: string | null;
  updated_at: string | null;
}
export interface EmployeeReasonCreate {
  employee_id: number;
  reason_code: string;
  reason_date: string;
  time_from: string | null;
  time_to: string | null;
  reference_no: string | null;
  remark: string | null;
}
export interface EmployeeReasonFilter {
  employee_id?: number;
  reason_code?: string;
  status?: RequestStatus;
  date_from?: string;
  date_to?: string;
}
export interface Paged<T> { data: T[]; meta: { page: number; limit: number; total: number } }
const valid = (v: EmployeeReason) => !!v && Number.isSafeInteger(v.id) && v.id > 0 &&
  Number.isSafeInteger(v.employee_id) && v.employee_id > 0 && typeof v.reason_code === 'string' &&
  typeof v.reason_date === 'string' && ['pending', 'approved', 'rejected'].includes(v.status);
const one = (v: { data: EmployeeReason }): EmployeeReason => {
  if (!v?.data || !valid(v.data)) throw new ApiError('invalid-response', 'Unexpected employee reason record.');
  return v.data;
};
export const employeeReasonsApi = {
  async list(session: AuthSession, page: number, filters: EmployeeReasonFilter, signal?: AbortSignal): Promise<Paged<EmployeeReason>> {
    const query = new URLSearchParams({ page: String(page), limit: '20' });
    if (filters.employee_id) query.set('employee_id', String(filters.employee_id));
    if (filters.reason_code) query.set('reason_code', filters.reason_code);
    if (filters.status) query.set('status', filters.status);
    if (filters.date_from) query.set('date_from', filters.date_from);
    if (filters.date_to) query.set('date_to', filters.date_to);
    const response = await apiRequest<Paged<EmployeeReason>>('/api/v1/employee-reasons', { headers: authorizationHeader(session), query, signal });
    if (!response || !Array.isArray(response.data) || !response.data.every(valid) || !response.meta ||
      response.meta.page !== page || !Number.isSafeInteger(response.meta.total) || response.meta.total < 0 ||
      !Number.isSafeInteger(response.meta.limit) || response.meta.limit < 1 || response.data.length > response.meta.limit) {
      throw new ApiError('invalid-response', 'Unexpected employee reasons list.');
    }
    return response;
  },
  async get(session: AuthSession, id: number): Promise<EmployeeReason> {
    return one(await apiRequest<{ data: EmployeeReason }>(`/api/v1/employee-reasons/${id}`, { headers: authorizationHeader(session) }));
  },
  async create(session: AuthSession, body: EmployeeReasonCreate): Promise<EmployeeReason> {
    return one(await apiRequest<{ data: EmployeeReason }>('/api/v1/employee-reasons', { method: 'POST', headers: authorizationHeader(session), body }));
  },
  async transition(session: AuthSession, id: number, action: 'approve' | 'reject'): Promise<EmployeeReason> {
    return one(await apiRequest<{ data: EmployeeReason }>(`/api/v1/employee-reasons/${id}/${action}`, {
      method: 'POST', headers: authorizationHeader(session),
    }));
  },
};
