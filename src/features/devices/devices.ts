import { apiRequest, ApiError } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export type DeviceType = 'fingerprint' | 'face' | 'card' | 'handkey' | 'other';
export interface Device {
  id: number;
  code: string;
  name: string;
  device_type: DeviceType;
  brand: string | null;
  ip_address: string | null;
  port: number | null;
  location_id: number | null;
  serial_no: string | null;
  is_active: boolean;
  last_sync_at: string | null;
  created_at: string;
  updated_at: string | null;
}
export interface DevicePayload {
  code: string;
  name: string;
  device_type: DeviceType;
  brand: string | null;
  ip_address: string | null;
  port: number | null;
  location_id: number | null;
  serial_no: string | null;
  is_active: boolean;
}
export interface ListFilters { location_id?: number; is_active?: boolean; search?: string }
export interface DevicePage {
  data: Device[];
  meta: { page: number; limit: number; total: number };
}
function checkPage(value: DevicePage): DevicePage {
  if (!Array.isArray(value?.data) || !value.meta || !Number.isSafeInteger(value.meta.total) ||
    !Number.isSafeInteger(value.meta.page) || !Number.isSafeInteger(value.meta.limit) ||
    !value.data.every(item => item && Number.isSafeInteger(item.id) && typeof item.code === 'string' && typeof item.name === 'string')) {
    throw new ApiError('invalid-response', 'Unexpected devices response.');
  }
  return value;
}
export const devicesApi = {
  async list(session: AuthSession, page: number, filters: ListFilters, signal?: AbortSignal): Promise<DevicePage> {
    const query = new URLSearchParams({ page: String(page), limit: '20' });
    if (filters.location_id) query.set('location_id', String(filters.location_id));
    if (filters.is_active !== undefined) query.set('is_active', String(filters.is_active));
    if (filters.search) query.set('search', filters.search);
    return checkPage(await apiRequest<DevicePage>('/api/v1/devices', { headers: authorizationHeader(session), query, signal }));
  },
  async create(session: AuthSession, body: DevicePayload): Promise<Device> {
    const result = await apiRequest<{data: Device}>('/api/v1/devices', {method:'POST',headers:authorizationHeader(session),body});
    return result.data;
  },
  async update(session: AuthSession, id: number, body: DevicePayload): Promise<Device> {
    const result = await apiRequest<{data: Device}>(`/api/v1/devices/${id}`, {method:'PUT',headers:authorizationHeader(session),body});
    return result.data;
  },
  async remove(session: AuthSession, id: number): Promise<void> {
    await apiRequest<void>(`/api/v1/devices/${id}`, {method:'DELETE',headers:authorizationHeader(session)});
  },
};
