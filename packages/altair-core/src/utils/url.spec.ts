import { describe, expect, it } from 'vitest';

import { urlWithParams } from './url';

describe('urlWithParams', () => {
  it('adds encoded query parameters to the URL path', () => {
    const result = urlWithParams('https://example.com/plugin', {
      token: 'abc123',
      state: 'a b&c',
    });

    expect(result).toBe('https://example.com/plugin?token=abc123&state=a+b%26c');
  });

  it('uses the URL origin and pathname without an existing fragment', () => {
    const result = urlWithParams('https://example.com/plugin?old=1#section', {
      token: 'abc123',
    });

    expect(result).toBe('https://example.com/plugin?token=abc123');
  });
});
