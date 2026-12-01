/**
 * P7-04A: dependency-free HTTP transport. NOT an authentication implementation.
 * No automatic token storage, token injection, cookie credentials or retry.
 */
import { frontendConfig } from '../../config/api';

export type ApiErrorKind = 'configuration' | 'network' | 'timeout' | 'http' | 'invalid-response';

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Readonly<Record<string, string>>;
  /** Structured URL parameters; path itself must not contain a query string. */
  query?: URLSearchParams;
}

/** Restrict paths to API-relative paths, never full URLs or protocol-relative URLs. */
function resolveUrl(path: string, query?: URLSearchParams): string {
  const base = frontendConfig.apiBaseUrl.trim();
  // Default to same-origin /api (Vite proxy in dev, reverse proxy in production).
  const effectiveBase = base || window.location.origin;
  if (!path.startsWith('/') || path.startsWith('//') || /[\\?#]/.test(path)) {
    throw new ApiError('configuration', 'Invalid API path.');
  }
  let root: URL;
  try { root = new URL(effectiveBase); }
  catch { throw new ApiError('configuration', 'Invalid backend URL.'); }
  if (!['http:', 'https:'].includes(root.protocol) || root.username || root.password || root.search || root.hash) {
    throw new ApiError('configuration', 'Backend URL must be HTTP(S) without credentials or query.');
  }
  // Backend root may include a prefix such as /gateway; callers supply absolute API paths.
  const queryString = query?.toString();
  return root.origin + root.pathname.replace(/\/$/, '') + path + (queryString ? `?${queryString}` : '');
}

/** Caller controls credentials and authorization only after OpenAPI verification. */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const url = resolveUrl(path, options.query);
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 15000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new ApiError('configuration', 'Invalid request timeout.');
  }
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const externalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', externalAbort, { once: true });
  if (options.signal?.aborted) controller.abort();
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  const hasBody = options.body !== undefined;
  if (hasBody) headers.set('Content-Type', 'application/json');

  try {
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
    });
    if (!response.ok) {
      const message = response.status === 401 ? 'Authentication required.'
        : response.status === 403 ? 'Access denied.'
        : response.status === 429 ? 'Too many requests. Try again later.'
        : response.status >= 500 ? 'Server is temporarily unavailable.'
        : `Request failed (${response.status}).`;
      throw new ApiError('http', message, response.status);
    }
    if (response.status === 204) return undefined as T;
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('application/json') && !contentType.toLowerCase().includes('+json')) {
      throw new ApiError('invalid-response', 'Expected a JSON response.');
    }
    try { return (await response.json()) as T; }
    catch { throw new ApiError('invalid-response', 'Server returned invalid JSON.'); }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) {
      if (options.signal?.aborted) throw new ApiError('network', 'Request cancelled.');
      throw new ApiError('timeout', 'Request timed out.');
    }
    throw new ApiError('network', 'Unable to reach the backend.');
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', externalAbort);
  }
}
