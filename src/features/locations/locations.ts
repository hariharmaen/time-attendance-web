/** Read-only location lookup for the reporting dashboard. Source: OpenAPI LocationListResponse. */
import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface Location {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
}
interface LocationPage {
  data: Location[];
  meta: { page: number; limit: number; total: number };
}

function validatePage(value: LocationPage): LocationPage {
  if (!value || !Array.isArray(value.data) || !value.meta ||
      !Number.isSafeInteger(value.meta.page) || value.meta.page < 1 ||
      !Number.isSafeInteger(value.meta.limit) || value.meta.limit < 1 ||
      !Number.isSafeInteger(value.meta.total) || value.meta.total < 0 ||
      !value.data.every(item => item && Number.isSafeInteger(item.id) && item.id > 0 &&
        typeof item.name === 'string' && typeof item.code === 'string' && typeof item.is_active === 'boolean')) {
    throw new ApiError('invalid-response', 'Unexpected locations response.');
  }
  return value;
}

export const locationsApi = {
  async listAll(session: AuthSession, signal?: AbortSignal): Promise<Location[]> {
    const all: Location[] = [];
    const seen = new Set<number>();
    // The endpoint is paginated; never silently omit locations beyond the first page.
    for (let page = 1; page <= 100; page++) {
      const query = new URLSearchParams({ page: String(page), limit: '100' });
      const result = validatePage(await apiRequest<LocationPage>('/api/v1/locations', {
        method: 'GET', headers: authorizationHeader(session), query, signal,
      }));
      if (result.meta.page !== page || result.data.length > result.meta.limit) {
        throw new ApiError('invalid-response', 'Unexpected location pagination.');
      }
      for (const location of result.data) {
        if (!seen.has(location.id)) { seen.add(location.id); all.push(location); }
      }
      if (page * result.meta.limit >= result.meta.total) {
        return all.sort((a, b) => a.name.localeCompare(b.name));
      }
      if (result.data.length === 0) {
        throw new ApiError('invalid-response', 'Location pagination ended unexpectedly.');
      }
    }
    throw new ApiError('invalid-response', 'Too many locations to display.');
  },
};


export type LocationPayload = { code: string; name: string; is_active: boolean };
export type LocationPagedResult = {
  data: Location[];
  meta: { page: number; limit: number; total: number };
};

/** Mutation permissions are enforced by the backend. No role or permission is inferred from the JWT. */
export const locationsManagementApi = {
  async list(session: AuthSession, page: number, limit = 20, signal?: AbortSignal): Promise<LocationPagedResult> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    return validatePage(await apiRequest<LocationPagedResult>('/api/v1/locations', {
      method: 'GET', headers: authorizationHeader(session), query, signal,
    }));
  },
  async create(session: AuthSession, payload: LocationPayload): Promise<Location> {
    const result = await apiRequest<{ data: Location }>('/api/v1/locations', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    });
    if (!result?.data || !Number.isSafeInteger(result.data.id)) throw new ApiError('invalid-response', 'Unexpected location response.');
    return result.data;
  },
  async update(session: AuthSession, id: number, payload: LocationPayload): Promise<Location> {
    const result = await apiRequest<{ data: Location }>(`/api/v1/locations/${id}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    });
    if (!result?.data || !Number.isSafeInteger(result.data.id)) throw new ApiError('invalid-response', 'Unexpected location response.');
    return result.data;
  },
  async remove(session: AuthSession, id: number): Promise<void> {
    await apiRequest<void>(`/api/v1/locations/${id}`, {
      method: 'DELETE', headers: authorizationHeader(session),
    });
  },
};
