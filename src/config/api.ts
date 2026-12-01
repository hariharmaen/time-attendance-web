/** Public build-time configuration only. Never place secrets in VITE_* variables. */
export const frontendConfig = {
  appTitle: import.meta.env.VITE_APP_TITLE || 'Time Attendance',
  // No network requests or auth flow in P7-03. Validate OpenAPI before enabling.
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '',
} as const;
