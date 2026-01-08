export const DEFAULT_BACKEND_BASE_URL = 'http://127.0.0.1:8080';

export function resolveBackendBaseUrl(baseUrl: string = DEFAULT_BACKEND_BASE_URL): string {
  const normalized = baseUrl.trim() || DEFAULT_BACKEND_BASE_URL;
  return normalized.endsWith('/') ? normalized.slice(0, -1) : normalized;
}

export function buildBackendHealthUrl(baseUrl?: string): string {
  return `${resolveBackendBaseUrl(baseUrl)}/api/v1/health`;
}

export function buildBackendActionStreamUrl(baseUrl?: string): string {
  return `${resolveBackendBaseUrl(baseUrl)}/api/v1/actions/stream`;
}
