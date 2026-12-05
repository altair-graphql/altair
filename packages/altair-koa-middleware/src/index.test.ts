import type * as KoaRouter from '@koa/router';
import { send } from '@koa/send';
import type { Stats } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import { createRouteExplorer } from './index';

vi.mock('@koa/send', () => ({
  send: vi.fn(),
}));

describe('createRouteExplorer', () => {
  it('sets the sandbox CSP based on the resolved path', async () => {
    const get = vi.fn();
    const router = { get } as unknown as KoaRouter;

    createRouteExplorer({
      router,
      url: '/altair',
      opts: {},
    });

    expect(get).toHaveBeenCalledTimes(3);
    const handler = get.mock.calls[2]![1] as (
      context: unknown
    ) => Promise<void>;
    const context = { params: { path: 'encoded-path' } };
    await handler(context);

    const options = vi.mocked(send).mock.calls[0]![2]!;
    const response = {
      setHeader: vi.fn(),
    } as unknown as Parameters<NonNullable<typeof options.setHeaders>>[0];
    options.setHeaders?.(
      response,
      '/dist/iframe-sandbox/index.html',
      {} as Stats
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Security-Policy',
      'sandbox allow-scripts'
    );
  });
});
