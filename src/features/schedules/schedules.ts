import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface Schedule {
  id: number; code: string; name: string; level_id: number | null; is_active: boolean;
  created_at: string; updated_at: string | null;
}
export interface ScheduleDetail {
  id: number; schedule_id: number; work_date: string; worktime_id: number; created_at: string;
}
export type SchedulePayload = Pick<Schedule, 'code' | 'name' | 'level_id' | 'is_active'>;
export type DetailPayload = Pick<ScheduleDetail, 'work_date' | 'worktime_id'>;
interface Page<T> { data: T[]; meta: { page: number; limit: number; total: number } }
function validSchedule(v: Schedule): boolean {
  return !!v && Number.isSafeInteger(v.id) && v.id > 0 && typeof v.code === 'string' &&
    typeof v.name === 'string' && typeof v.is_active === 'boolean' &&
    (v.level_id === null || Number.isSafeInteger(v.level_id) && v.level_id > 0);
}
function validDetail(v: ScheduleDetail): boolean {
  return !!v && Number.isSafeInteger(v.id) && v.id > 0 && Number.isSafeInteger(v.schedule_id) && v.schedule_id > 0 &&
    /^\d{4}-\d{2}-\d{2}$/.test(v.work_date) && Number.isSafeInteger(v.worktime_id) && v.worktime_id > 0;
}
function validatePage<T>(result: Page<T>, page: number, validate: (value: T) => boolean): Page<T> {
  if (!result || !Array.isArray(result.data) || !result.meta || result.meta.page !== page ||
      !Number.isSafeInteger(result.meta.limit) || result.meta.limit < 1 ||
      !Number.isSafeInteger(result.meta.total) || result.meta.total < 0 ||
      result.data.length > result.meta.limit || !result.data.every(validate)) {
    throw new ApiError('invalid-response', 'Unexpected schedule response.');
  }
  return result;
}
function one<T>(result: { data: T }, validate: (value: T) => boolean): T {
  if (!result?.data || !validate(result.data)) throw new ApiError('invalid-response', 'Unexpected schedule response.');
  return result.data;
}
function query(page: number, limit = 20) { return new URLSearchParams({ page: String(page), limit: String(limit) }); }
export const schedulesApi = {
  async list(session: AuthSession, page: number, limit = 20, signal?: AbortSignal): Promise<Page<Schedule>> {
    return validatePage(await apiRequest<Page<Schedule>>('/api/v1/schedules', {
      method: 'GET', headers: authorizationHeader(session), query: query(page, limit), signal,
    }), page, validSchedule);
  },
  async create(session: AuthSession, payload: SchedulePayload): Promise<Schedule> {
    return one(await apiRequest<{ data: Schedule }>('/api/v1/schedules', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    }), validSchedule);
  },
  async update(session: AuthSession, id: number, payload: SchedulePayload): Promise<Schedule> {
    return one(await apiRequest<{ data: Schedule }>(`/api/v1/schedules/${id}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    }), validSchedule);
  },
  async remove(session: AuthSession, id: number): Promise<void> {
    await apiRequest<void>(`/api/v1/schedules/${id}`, { method: 'DELETE', headers: authorizationHeader(session) });
  },
  async listDetails(session: AuthSession, id: number, page: number, signal?: AbortSignal): Promise<Page<ScheduleDetail>> {
    return validatePage(await apiRequest<Page<ScheduleDetail>>(`/api/v1/schedules/${id}/details`, {
      method: 'GET', headers: authorizationHeader(session), query: query(page), signal,
    }), page, validDetail);
  },
  async createDetail(session: AuthSession, id: number, payload: DetailPayload): Promise<ScheduleDetail> {
    return one(await apiRequest<{ data: ScheduleDetail }>(`/api/v1/schedules/${id}/details`, {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    }), validDetail);
  },
  async updateDetail(session: AuthSession, id: number, detailId: number, payload: DetailPayload): Promise<ScheduleDetail> {
    return one(await apiRequest<{ data: ScheduleDetail }>(`/api/v1/schedules/${id}/details/${detailId}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    }), validDetail);
  },
  async removeDetail(session: AuthSession, id: number, detailId: number): Promise<void> {
    await apiRequest<void>(`/api/v1/schedules/${id}/details/${detailId}`, { method: 'DELETE', headers: authorizationHeader(session) });
  },
};
