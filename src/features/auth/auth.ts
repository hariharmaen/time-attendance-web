import { apiRequest, ApiError } from '../../lib/api/client';

/** The backend contract returns an access token, not a browser refresh token. */
export type AuthSession = Readonly<{
  accessToken: string;
  expiresAt: number;
  /** Display label captured only after a successful login; never used for authorization. */
  username?: string;
}>;

interface LoginResponse {
  data: {
    access_token: string;
    token_type: 'Bearer';
    expires_at: string;
  };
}

/** Treat JWT as opaque. Permissions and identity are enforced by the backend. */
export async function signIn(username: string, password: string): Promise<AuthSession> {
  const result = await apiRequest<LoginResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  const data = result?.data;
  if (!data || typeof data.access_token !== 'string' || !data.access_token ||
      data.token_type !== 'Bearer' || typeof data.expires_at !== 'string') {
    throw new ApiError('invalid-response', 'Unexpected login response.');
  }
  const expiry = Date.parse(data.expires_at);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) {
    throw new ApiError('invalid-response', 'The server returned an expired session.');
  }
  return { accessToken: data.access_token, expiresAt: expiry, username: username.trim() };
}

export function sessionIsActive(session: AuthSession | null): session is AuthSession {
  return !!session && session.expiresAt > Date.now();
}

/** Use only on protected requests. No persistent token storage. */
export function authorizationHeader(session: AuthSession): Readonly<Record<string, string>> {
  if (!sessionIsActive(session)) throw new ApiError('http', 'Session expired. Please sign in again.', 401);
  return { Authorization: `Bearer ${session.accessToken}` };
}

export function friendlyLoginError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Incorrect username/password or inactive account.';
    if (error.status === 429) return 'Too many login attempts. Please try again later.';
    if (error.kind === 'configuration') return 'API configuration is missing or invalid.';
    return error.message;
  }
  return 'Unable to sign in. Please try again.';
}
