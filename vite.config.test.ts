import { describe, expect, it } from 'vitest';

import viteConfig from './vite.config';

describe('vite config', () => {
  it('should use a relative asset base for local file loading', () => {
    expect(viteConfig.base).toBe('./');
  });
});
