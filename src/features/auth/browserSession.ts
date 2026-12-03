import { sessionIsActive, type AuthSession } from './auth';

// Temporary per-tab persistence for development. sessionStorage is readable by JS;
// production should evaluate a server-managed HttpOnly cookie session.
const KEY = 'time-attendance.auth.v1';

export function readStoredSession(): { session: AuthSession | null; expired: boolean } {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return { session: null, expired: false };
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') throw new Error('Invalid session');
    const candidate = value as Record<string, unknown>;
    if (typeof candidate.accessToken !== 'string' || !candidate.accessToken ||
        typeof candidate.expiresAt !== 'number' || !Number.isFinite(candidate.expiresAt)) {
      throw new Error('Invalid session');
    }
    const username = typeof candidate.username === 'string' && candidate.username.trim().length <= 64
      ? candidate.username.trim() : undefined;
    const session: AuthSession = { accessToken: candidate.accessToken, expiresAt: candidate.expiresAt, ...(username ? { username } : {}) };
    if (!sessionIsActive(session)) {
      sessionStorage.removeItem(KEY);
      return { session: null, expired: true };
    }
    return { session, expired: false };
  } catch {
    try { sessionStorage.removeItem(KEY); } catch { /* blocked storage */ }
    return { session: null, expired: false };
  }
}

export function saveStoredSession(session: AuthSession): void {
  try { sessionStorage.setItem(KEY, JSON.stringify(session)); }
  catch { /* private mode or blocked storage: memory-only session remains usable */ }
}

export function clearStoredSession(): void {
  try { sessionStorage.removeItem(KEY); }
  catch { /* blocked storage */ }
}
