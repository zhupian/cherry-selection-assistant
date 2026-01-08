export const DEFAULT_RENDERER_DEV_BASE_URL = 'http://localhost:5173';

export function resolveRendererDevBaseUrl(baseUrl: string = DEFAULT_RENDERER_DEV_BASE_URL): string {
  const normalized = baseUrl.trim() || DEFAULT_RENDERER_DEV_BASE_URL;
  return normalized.endsWith('/') ? normalized.slice(0, -1) : normalized;
}

export function buildRendererPageUrl(page: 'toolbar' | 'action' | 'settings', baseUrl?: string): string {
  return `${resolveRendererDevBaseUrl(baseUrl)}/${page}.html`;
}
