/** Read-only organization levels for Dashboard. Backend GET /api/v1/levels. */
import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface OrganizationLevel {
  id: number;
  code: string;
  name: string;
  parent_id: number | null;
  level_no: number;
}
interface LevelPage {
  data: OrganizationLevel[];
  meta: { page: number; limit: number; total: number };
}
function validateLevelPage(value: LevelPage, expectedPage: number): void {
  if (!value || !Array.isArray(value.data) || !value.meta ||
      value.meta.page !== expectedPage || !Number.isSafeInteger(value.meta.limit) ||
      value.meta.limit < 1 || !Number.isSafeInteger(value.meta.total) || value.meta.total < 0 ||
      value.data.length > value.meta.limit || !value.data.every(item =>
        item && Number.isSafeInteger(item.id) && item.id > 0 &&
        typeof item.code === 'string' && typeof item.name === 'string' &&
        Number.isSafeInteger(item.level_no) &&
        (item.parent_id === null || (Number.isSafeInteger(item.parent_id) && item.parent_id > 0)))) {
    throw new ApiError('invalid-response', 'Unexpected organization levels response.');
  }
}
export const levelsApi = {
  async listAll(session: AuthSession, signal?: AbortSignal): Promise<OrganizationLevel[]> {
    const all: OrganizationLevel[] = [];
    const seen = new Set<number>();
    for (let page = 1; page <= 100; page++) {
      const query = new URLSearchParams({ page: String(page), limit: '100' });
      const result = await apiRequest<LevelPage>('/api/v1/levels', {
        method: 'GET', headers: authorizationHeader(session), query, signal,
      });
      validateLevelPage(result, page);
      for (const level of result.data) {
        if (!seen.has(level.id)) { seen.add(level.id); all.push(level); }
      }
      if (page * result.meta.limit >= result.meta.total) {
        return all.sort((a, b) => a.level_no - b.level_no || a.name.localeCompare(b.name));
      }
      if (result.data.length === 0) throw new ApiError('invalid-response', 'Level pagination ended unexpectedly.');
    }
    throw new ApiError('invalid-response', 'Too many organization levels to display.');
  },
};

export type LevelPayload = { code: string; name: string; level_no: number; parent_id: number | null };
export type LevelPagedResult = { data: OrganizationLevel[]; meta: { page: number; limit: number; total: number } };
/** Backend remains authoritative for levels.create/update/delete permissions. */
export const levelsManagementApi = {
  async list(session: AuthSession, page: number, limit = 20, signal?: AbortSignal): Promise<LevelPagedResult> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    const result = await apiRequest<LevelPagedResult>('/api/v1/levels', {
      method: 'GET', headers: authorizationHeader(session), query, signal,
    });
    validateLevelPage(result, page);
    return result;
  },
  async create(session: AuthSession, payload: LevelPayload): Promise<OrganizationLevel> {
    const result = await apiRequest<{ data: OrganizationLevel }>('/api/v1/levels', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    });
    if (!result?.data || !Number.isSafeInteger(result.data.id)) throw new ApiError('invalid-response', 'Unexpected level response.');
    return result.data;
  },
  async update(session: AuthSession, id: number, payload: LevelPayload): Promise<OrganizationLevel> {
    const result = await apiRequest<{ data: OrganizationLevel }>(`/api/v1/levels/${id}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    });
    if (!result?.data || !Number.isSafeInteger(result.data.id)) throw new ApiError('invalid-response', 'Unexpected level response.');
    return result.data;
  },
  async remove(session: AuthSession, id: number): Promise<void> {
    await apiRequest<void>(`/api/v1/levels/${id}`, {
      method: 'DELETE', headers: authorizationHeader(session),
    });
  },
};
