import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiAuthError, ApiCompatibilityError, DesktopApiClient } from '@/lib/api';

afterEach(() => vi.restoreAllMocks());

describe('aria2 JSON-RPC client', () => {
  it('queues the original URL and forwards only supported non-authentication headers', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (!(input instanceof Request)) throw new Error('Expected a Request');
      expect(input.url).toBe('http://127.0.0.1:9860/jsonrpc');
      const request: unknown = await input.json();
      expect(request).toMatchObject({
        jsonrpc: '2.0',
        method: 'aria2.addUri',
        params: [
          'token:rpc-secret',
          ['https://example.com/file.zip'],
          { out: 'file.zip', header: ['Accept: application/zip'] },
        ],
      });
      expect(JSON.stringify(request)).not.toContain('source-secret');
      if (!request || typeof request !== 'object' || !('id' in request))
        throw new Error('Missing id');
      return Response.json({ jsonrpc: '2.0', id: request.id, result: '1234abcd' });
    });
    const client = new DesktopApiClient({ port: 9860, secret: 'rpc-secret' });
    await expect(
      client.addDownload({
        url: 'https://example.com/file.zip',
        finalUrl: 'https://cdn.example.com/file.zip',
        filename: 'file.zip',
        cookie: 'source-secret',
        requestHeaders: [
          { name: 'Authorization', value: 'source-secret' },
          { name: 'Accept', value: 'application/zip' },
        ],
      }),
    ).resolves.toEqual({ action: 'added', gid: '1234abcd' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('recognizes an unauthorized JSON-RPC reply', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (!(input instanceof Request)) throw new Error('Expected a Request');
      const request: unknown = await input.json();
      if (!request || typeof request !== 'object' || !('id' in request))
        throw new Error('Missing id');
      return Response.json(
        { jsonrpc: '2.0', id: request.id, error: { code: 1, message: 'Unauthorized' } },
        { status: 400 },
      );
    });
    const client = new DesktopApiClient({ port: 9860, secret: 'incorrect' });
    await expect(client.ping()).rejects.toBeInstanceOf(ApiAuthError);
  });

  it('rejects invalid RPC responses and leaves unsupported URLs with the browser', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ status: 'ok' }));
    const client = new DesktopApiClient({ port: 9860, secret: '' });
    await expect(client.ping()).rejects.toBeInstanceOf(ApiCompatibilityError);
    await expect(
      client.addDownload({ url: 'blob:https://example.com/abc' }),
    ).resolves.toMatchObject({
      action: 'fallback',
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
