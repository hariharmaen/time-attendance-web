import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

/** Only the standard, redacted employee representation is returned by the backend. */
export type EmployeeStatus = 'active' | 'resign' | 'suspend';
export interface Employee {
  id: number;
  emp_code: string;
  name: string;
  level_id: number | null;
  location_id: number | null; // Legacy authorization scope; NOT an organization level.
  position_id: number | null;
  join_date: string | null;
  resign_date: string | null;
  status: EmployeeStatus;
  created_at: string;
  updated_at: string | null;
}
export interface EmployeeCreate {
  emp_code: string;
  name: string;
  level_id: number | null;
  position_id: number | null;
  join_date: string | null;
  status: EmployeeStatus;
  /** Optional legacy location assignment required by some backend scope policies. */
  location_id?: number | null;
}
export type EmployeeUpdate = Partial<Pick<Employee, 'name' | 'level_id' | 'position_id' | 'join_date' | 'resign_date' | 'status'>>;
export interface EmployeeFilters { level_id?: number; position_id?: number; status?: EmployeeStatus }
interface Page { data: Employee[]; meta: { page: number; limit: number; total: number } }
const statusValues: EmployeeStatus[] = ['active', 'resign', 'suspend'];
function validEmployee(e: Employee): boolean {
  return !!e && Number.isSafeInteger(e.id) && e.id > 0 &&
    typeof e.emp_code === 'string' && typeof e.name === 'string' &&
    (e.level_id === null || (Number.isSafeInteger(e.level_id) && e.level_id > 0)) &&
    (e.position_id === null || (Number.isSafeInteger(e.position_id) && e.position_id > 0)) &&
    (e.location_id === null || (Number.isSafeInteger(e.location_id) && e.location_id > 0)) &&
    (e.join_date === null || typeof e.join_date === 'string') &&
    (e.resign_date === null || typeof e.resign_date === 'string') &&
    statusValues.includes(e.status);
}
function one(value: { data: Employee }): Employee {
  if (!value?.data || !validEmployee(value.data)) throw new ApiError('invalid-response', 'Unexpected employee response.');
  return value.data;
}
export const employeesApi = {
  async search(session: AuthSession, term: string, signal?: AbortSignal): Promise<Page> {
    const query = new URLSearchParams({ page: '1', limit: '10', search: term.trim() });
    const result = await apiRequest<Page>('/api/v1/employees', { headers: authorizationHeader(session), query, signal });
    if (!result || !Array.isArray(result.data) || !result.meta ||
      result.meta.page !== 1 || !Number.isSafeInteger(result.meta.total) || result.meta.total < 0 ||
      result.meta.limit !== 10 || result.data.length > 10 || !result.data.every(validEmployee)) {
      throw new ApiError('invalid-response', 'Unexpected employee search response.');
    }
    return result;
  },
  async list(session: AuthSession, page: number, filters: EmployeeFilters, signal?: AbortSignal): Promise<Page> {
    const query = new URLSearchParams({ page: String(page), limit: '20' });
    if (filters.level_id) query.set('level_id', String(filters.level_id));
    if (filters.position_id) query.set('position_id', String(filters.position_id));
    if (filters.status) query.set('status', filters.status);
    const result = await apiRequest<Page>('/api/v1/employees', { headers: authorizationHeader(session), query, signal });
    if (!result || !Array.isArray(result.data) || !result.meta ||
      result.meta.page !== page || !Number.isSafeInteger(result.meta.total) || result.meta.total < 0 ||
      !Number.isSafeInteger(result.meta.limit) || result.meta.limit < 1 ||
      result.data.length > result.meta.limit || !result.data.every(validEmployee)) {
      throw new ApiError('invalid-response', 'Unexpected employee list response.');
    }
    return result;
  },
  async create(session: AuthSession, payload: EmployeeCreate): Promise<Employee> {
    return one(await apiRequest<{ data: Employee }>('/api/v1/employees', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    }));
  },
  async update(session: AuthSession, id: number, payload: EmployeeUpdate): Promise<Employee> {
    return one(await apiRequest<{ data: Employee }>(`/api/v1/employees/${id}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    }));
  },
  async remove(session: AuthSession, id: number): Promise<void> {
    await apiRequest<void>(`/api/v1/employees/${id}`, {
      method: 'DELETE', headers: authorizationHeader(session),
    });
  },
};
