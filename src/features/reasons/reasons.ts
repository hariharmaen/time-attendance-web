import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface Reason {
  code: string;
  name: string;
  category_code: string | null;
  is_active: boolean;
}
export interface ReasonCategory { code: string; name: string; sort_order: number; is_active: boolean }
export type ReasonPayload = Reason;
export type CategoryPayload = ReasonCategory;
export interface Page<T> { data: T[]; meta: { page: number; limit: number; total: number } }
export interface ReasonFilters { categoryCode?: string; isActive?: boolean }

function validPage<T>(value: Page<T>, validate: (item: T) => boolean): Page<T> {
  if (!value || !Array.isArray(value.data) || !value.data.every(validate) || !value.meta ||
    !Number.isSafeInteger(value.meta.page) || value.meta.page < 1 ||
    !Number.isSafeInteger(value.meta.limit) || value.meta.limit < 1 ||
    !Number.isSafeInteger(value.meta.total) || value.meta.total < 0 ||
    value.data.length > value.meta.limit) {
    throw new ApiError('invalid-response', 'Unexpected Reasons API response.');
  }
  return value;
}
const validReason = (r: Reason) => !!r && typeof r.code === 'string' && typeof r.name === 'string' &&
  (r.category_code === null || typeof r.category_code === 'string') && typeof r.is_active === 'boolean';
const validCategory = (r: ReasonCategory) => !!r && typeof r.code === 'string' && typeof r.name === 'string' &&
  Number.isInteger(r.sort_order) && typeof r.is_active === 'boolean';
function reasonData(value: { data: Reason }): Reason {
  if (!value?.data || !validReason(value.data)) throw new ApiError('invalid-response', 'Unexpected reason record.');
  return value.data;
}

function categoryData(value: { data: ReasonCategory }): ReasonCategory {
  if (!value?.data || !validCategory(value.data)) throw new ApiError('invalid-response', 'Unexpected category record.');
  return value.data;
}

export const reasonsApi = {
  async list(session: AuthSession, page: number, limit: number, filters: ReasonFilters, signal?: AbortSignal): Promise<Page<Reason>> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (filters.categoryCode) query.set('category_code', filters.categoryCode);
    if (filters.isActive !== undefined) query.set('is_active', String(filters.isActive));
    return validPage(await apiRequest<Page<Reason>>('/api/v1/reasons', {
      headers: authorizationHeader(session), query, signal,
    }), validReason);
  },
  async categories(session: AuthSession, signal?: AbortSignal): Promise<ReasonCategory[]> {
    const all: ReasonCategory[] = [];
    for (let page = 1; page <= 100; page++) {
      const query = new URLSearchParams({ page: String(page), limit: '100' });
      const result = validPage(await apiRequest<Page<ReasonCategory>>('/api/v1/reason-categories', {
        headers: authorizationHeader(session), query, signal,
      }), validCategory);
      if (result.meta.page !== page) throw new ApiError('invalid-response', 'Unexpected category pagination.');
      all.push(...result.data);
      if (page * result.meta.limit >= result.meta.total) return all.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
      if (!result.data.length) throw new ApiError('invalid-response', 'Category pagination ended unexpectedly.');
    }
    throw new ApiError('invalid-response', 'Too many categories.');
  },
  async createCategory(session: AuthSession, payload: CategoryPayload): Promise<ReasonCategory> {
    return categoryData(await apiRequest<{ data: ReasonCategory }>('/api/v1/reason-categories', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    }));
  },
  async updateCategory(session: AuthSession, code: string, payload: CategoryPayload): Promise<ReasonCategory> {
    return categoryData(await apiRequest<{ data: ReasonCategory }>(`/api/v1/reason-categories/${encodeURIComponent(code)}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    }));
  },
  async removeCategory(session: AuthSession, code: string): Promise<void> {
    await apiRequest<void>(`/api/v1/reason-categories/${encodeURIComponent(code)}`, {
      method: 'DELETE', headers: authorizationHeader(session),
    });
  },
  async create(session: AuthSession, payload: ReasonPayload): Promise<Reason> {
    return reasonData(await apiRequest<{ data: Reason }>('/api/v1/reasons', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    }));
  },
  async update(session: AuthSession, code: string, payload: ReasonPayload): Promise<Reason> {
    return reasonData(await apiRequest<{ data: Reason }>(`/api/v1/reasons/${encodeURIComponent(code)}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    }));
  },
  async remove(session: AuthSession, code: string): Promise<void> {
    await apiRequest<void>(`/api/v1/reasons/${encodeURIComponent(code)}`, {
      method: 'DELETE', headers: authorizationHeader(session),
    });
  },
};
