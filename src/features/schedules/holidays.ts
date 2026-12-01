import { ApiError, apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface Holiday {
  id: number;
  holiday_date: string;
  name: string;
  is_national: boolean;
  created_at: string;
}
interface HolidayPage { data: Holiday[]; meta: { page: number; limit: number; total: number } }
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
export const holidaysApi = {
  async listRange(session: AuthSession, from: string, to: string, signal?: AbortSignal): Promise<Holiday[]> {
    const records: Holiday[] = [];
    for (let page = 1; page <= 100; page++) {
      const response = await apiRequest<HolidayPage>('/api/v1/holidays', {
        method: 'GET', headers: authorizationHeader(session), signal,
        query: new URLSearchParams({ page: String(page), limit: '100', date_from: from, date_to: to }),
      });
      if (!response || !Array.isArray(response.data) || !response.meta ||
          !Number.isSafeInteger(response.meta.total) || response.meta.total < 0 ||
          !Number.isSafeInteger(response.meta.limit) || response.meta.limit < 1 ||
          !response.data.every(h => Number.isSafeInteger(h.id) && h.id > 0 &&
            datePattern.test(h.holiday_date) && typeof h.name === 'string' && typeof h.is_national === 'boolean')) {
        throw new ApiError('invalid-response', 'Unexpected holidays response.');
      }
      records.push(...response.data);
      if (page * response.meta.limit >= response.meta.total) return records;
      if (!response.data.length) throw new Error('Holiday pagination stopped unexpectedly.');
    }
    throw new Error('Too many holidays to display.');
  },
};
