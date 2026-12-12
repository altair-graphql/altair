import { describe, expect, it } from 'vitest';

import { resolveProtocolFilePath } from './protocol-path';

describe('resolveProtocolFilePath', () => {
  const requestDirectory = '/app/dist';

  it('resolves paths inside the distribution directory', () => {
    expect(resolveProtocolFilePath(requestDirectory, '/assets/app.js')).toBe(
      '/app/dist/assets/app.js'
    );
  });

  it.each(['/../secrets.txt', '/..\\secrets.txt', '/%2e%2e/secrets.txt'])(
    'rejects traversal path %s',
    (pathname) => {
      expect(() =>
        resolveProtocolFilePath(requestDirectory, pathname)
      ).toThrow('outside the distribution directory');
    }
  );

  it('rejects malformed encoded paths', () => {
    expect(() =>
      resolveProtocolFilePath(requestDirectory, '/%invalid')
    ).toThrow('Invalid encoded protocol path');
  });
});
