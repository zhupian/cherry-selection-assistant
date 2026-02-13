import { describe, expect, it } from 'vitest';

import { shouldUseRendererDevServer } from './runtime';

describe('shouldUseRendererDevServer', () => {
  it('should use the dev server in unpackaged development mode', () => {
    expect(
      shouldUseRendererDevServer({
        isPackaged: false,
        isLocalBundle: false
      })
    ).toBe(true);
  });

  it('should not use the dev server for the local release bundle', () => {
    expect(
      shouldUseRendererDevServer({
        isPackaged: false,
        isLocalBundle: true
      })
    ).toBe(false);
  });

  it('should not use the dev server for packaged apps', () => {
    expect(
      shouldUseRendererDevServer({
        isPackaged: true,
        isLocalBundle: false
      })
    ).toBe(false);
  });
});
