import { describe, expect, it } from 'vitest';
import { findCustomProtocolUrlInArgv } from './index';

describe('findCustomProtocolUrlInArgv', () => {
  it('returns a valid Altair URL', () => {
    expect(
      findCustomProtocolUrlInArgv([
        '--some-flag',
        'altair://open?url=https%3A%2F%2Fexample.com',
      ])
    ).toBe('altair://open?url=https%3A%2F%2Fexample.com');
  });

  it('ignores arguments that contain additional command-line text', () => {
    expect(
      findCustomProtocolUrlInArgv([
        'altair://open?url=https%3A%2F%2Fexample.com --flag',
      ])
    ).toBeUndefined();
  });

  it('ignores URLs using another protocol', () => {
    expect(findCustomProtocolUrlInArgv(['https://example.com'])).toBeUndefined();
  });
});
