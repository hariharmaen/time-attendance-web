import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface Position {
  id: number;
  code: string;
  name: string;
  meal_allowance: number;
  transport_allowance: number;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}
export type PositionPayload = Pick<Position, 'code' | 'name' | 'meal_allowance' | 'transport_allowance' | 'is_active'>;
interface PositionPage {
  data: Position[];
  meta: { page: number; limit: number; total: number };
}
function validPosition(value: Position): boolean {
  return !!value && Number.isSafeInteger(value.id) && value.id > 0 &&
    typeof value.code === 'string' && typeof value.name === 'string' &&
    typeof value.meal_allowance === 'number' && Number.isFinite(value.meal_allowance) &&
    typeof value.transport_allowance === 'number' && Number.isFinite(value.transport_allowance) &&
    typeof value.is_active === 'boolean';
}
function unwrapPosition(result: { data: Position }): Position {
  if (!result?.data || !validPosition(result.data)) {
    throw new ApiError('invalid-response', 'Unexpected position response.');
  }
  return result.data;
}

export const positionsApi = {
  async list(session: AuthSession, page: number, limit = 20, signal?: AbortSignal): Promise<PositionPage> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    const result = await apiRequest<PositionPage>('/api/v1/positions', {
      method: 'GET', headers: authorizationHeader(session), query, signal,
    });
    if (!result || !Array.isArray(result.data) || !result.meta ||
      result.meta.page !== page || !Number.isSafeInteger(result.meta.limit) || result.meta.limit < 1 ||
      !Number.isSafeInteger(result.meta.total) || result.meta.total < 0 ||
      result.data.length > result.meta.limit || !result.data.every(validPosition)) {
      throw new ApiError('invalid-response', 'Unexpected positions response.');
    }
    return result;
  },
  async create(session: AuthSession, payload: PositionPayload): Promise<Position> {
    return unwrapPosition(await apiRequest<{ data: Position }>('/api/v1/positions', {
      method: 'POST', headers: authorizationHeader(session), body: payload,
    }));
  },
  async update(session: AuthSession, id: number, payload: PositionPayload): Promise<Position> {
    return unwrapPosition(await apiRequest<{ data: Position }>(`/api/v1/positions/${id}`, {
      method: 'PUT', headers: authorizationHeader(session), body: payload,
    }));
  },
  async remove(session: AuthSession, id: number): Promise<void> {
    await apiRequest<void>(`/api/v1/positions/${id}`, {
      method: 'DELETE', headers: authorizationHeader(session),
    });
  },
};
