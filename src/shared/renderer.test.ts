import { describe, expect, it } from 'vitest';

import {
  DEFAULT_RENDERER_DEV_BASE_URL,
  buildRendererPageUrl,
  resolveRendererDevBaseUrl
} from './renderer';

describe('resolveRendererDevBaseUrl', () => {
  it('should default to localhost for vite dev server', () => {
    expect(resolveRendererDevBaseUrl()).toBe(DEFAULT_RENDERER_DEV_BASE_URL);
  });

  it('should trim whitespace and trailing slash', () => {
    expect(resolveRendererDevBaseUrl(' http://127.0.0.1:4173/ ')).toBe('http://127.0.0.1:4173');
  });
});

describe('buildRendererPageUrl', () => {
  it('should build a dev page url from the base url', () => {
    expect(buildRendererPageUrl('settings', 'http://localhost:5173/')).toBe('http://localhost:5173/settings.html');
  });
});
