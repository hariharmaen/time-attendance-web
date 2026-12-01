import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface Worktime {
  id: number;
  code: string;
  name: string;
  level_id: number | null;
  begin_time: string;
  end_time: string;
  begin_lunch: string | null;
  end_lunch: string | null;
  is_overnight: boolean;
  is_holiday: boolean;
  color: string | null;
  break_minutes: number;
  created_at: string;
  updated_at: string | null;
}

export type WorktimePayload = Pick<Worktime, 'code' | 'name' | 'level_id' | 'begin_time' | 'end_time' | 'begin_lunch' | 'end_lunch' | 'is_overnight' | 'is_holiday' | 'color' | 'break_minutes'>;
interface Page { data: Worktime[]; meta: { page: number; limit: number; total: number } }
const timePattern = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;

function valid(row: Worktime): boolean {
  return !!row && Number.isSafeInteger(row.id) && row.id > 0 &&
    typeof row.code === 'string' && typeof row.name === 'string' &&
    (row.level_id === null || (Number.isSafeInteger(row.level_id) && row.level_id > 0)) &&
    timePattern.test(row.begin_time) && timePattern.test(row.end_time) &&
    (row.begin_lunch === null || timePattern.test(row.begin_lunch)) &&
    (row.end_lunch === null || timePattern.test(row.end_lunch)) &&
    typeof row.is_overnight === 'boolean' && typeof row.is_holiday === 'boolean' &&
    (row.color === null || typeof row.color === 'string') &&
    Number.isSafeInteger(row.break_minutes) && row.break_minutes >= 0;
}
function unwrap(response: { data: Worktime }): Worktime {
  if (!response?.data || !valid(response.data)) throw new ApiError('invalid-response', 'Unexpected worktime response.');
  return response.data;
}
export const worktimesApi = {
  async list(session: AuthSession, page: number, limit = 20, signal?: AbortSignal): Promise<Page> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    const response = await apiRequest<Page>('/api/v1/worktimes', {
      method: 'GET', headers: authorizationHeader(session), query, signal,
    });
    if (!response || !Array.isArray(response.data) || !response.meta || response.meta.page !== page ||
      !Number.isSafeInteger(response.meta.limit) || response.meta.limit < 1 ||
      !Number.isSafeInteger(response.meta.total) || response.meta.total < 0 ||
      response.data.length > response.meta.limit || !response.data.every(valid)) {
      throw new ApiError('invalid-response', 'Unexpected worktimes list response.');
    }
    return response;
  },
  async create(session: AuthSession, payload: WorktimePayload): Promise<Worktime> {
    return unwrap(await apiRequest<{data: Worktime}>('/api/v1/worktimes', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    }));
  },
  async update(session: AuthSession, id: number, payload: WorktimePayload): Promise<Worktime> {
    return unwrap(await apiRequest<{data: Worktime}>(`/api/v1/worktimes/${id}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    }));
  },
  async remove(session: AuthSession, id: number): Promise<void> {
    await apiRequest<void>(`/api/v1/worktimes/${id}`, { method: 'DELETE', headers: authorizationHeader(session) });
  },
};
