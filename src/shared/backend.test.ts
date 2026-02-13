import { describe, expect, it } from 'vitest';

import {
  DEFAULT_BACKEND_BASE_URL,
  buildBackendActionStreamUrl,
  buildBackendHealthUrl,
  resolveBackendBaseUrl
} from './backend';

describe('resolveBackendBaseUrl', () => {
  it('should keep the default backend address when input is empty', () => {
    expect(resolveBackendBaseUrl()).toBe(DEFAULT_BACKEND_BASE_URL);
  });

  it('should trim whitespace and trailing slash from backend address', () => {
    expect(resolveBackendBaseUrl(' http://127.0.0.1:18080/ ')).toBe('http://127.0.0.1:18080');
  });
});

describe('backend url builders', () => {
  it('should build the backend health url from the base url', () => {
    expect(buildBackendHealthUrl('http://127.0.0.1:18080/')).toBe('http://127.0.0.1:18080/api/v1/health');
  });

  it('should build the action stream url from the base url', () => {
    expect(buildBackendActionStreamUrl('http://127.0.0.1:18080/')).toBe(
      'http://127.0.0.1:18080/api/v1/actions/stream'
    );
  });
});
