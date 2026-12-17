import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiAuthError, ApiCompatibilityError, DesktopApiClient } from '@/lib/api';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('aria2 JSON-RPC client', () => {
  it.each(['ws', 'wss'] as const)('uses %s for authenticated task control', async (protocol) => {
    vi.useFakeTimers();
    const opened = vi.fn();
    const close = vi.fn();
    class Socket {
      onopen?: () => void;
      onmessage?: (event: { data: string }) => void;
      close = close;
      constructor(url: string) {
        opened();
        expect(url).toBe(protocol + '://nas:9860/jsonrpc');
        queueMicrotask(() => this.onopen?.());
      }
      send(payload: string) {
        const request = JSON.parse(payload);
        expect(request).toMatchObject({ method: 'aria2.pause', params: ['token:secret', 'gid'] });
        this.onmessage?.({
          data: JSON.stringify({ jsonrpc: '2.0', method: 'aria2.onDownloadStart' }),
        });
        this.onmessage?.({
          data: JSON.stringify({ jsonrpc: '2.0', id: request.id, result: 'gid' }),
        });
      }
    }
    vi.stubGlobal('WebSocket', Socket);
    const client = new DesktopApiClient({ host: 'nas', port: 9860, secret: 'secret', protocol });
    await expect(client.pauseTask('gid')).resolves.toEqual({ status: 'ok' });
    await expect(client.pauseTask('gid')).resolves.toEqual({ status: 'ok' });
    expect(opened).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(30000);
    expect(close).toHaveBeenCalledOnce();
    await expect(client.pauseTask('gid')).resolves.toEqual({ status: 'ok' });
    expect(opened).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(30000);
  });

  it.each([undefined, 'https'] as const)(
    'queues the original URL and forwards only supported non-authentication headers',
    async (protocol) => {
      const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        if (!(input instanceof Request)) throw new Error('Expected a Request');
        expect(input.url).toBe((protocol ?? 'http') + '://127.0.0.1:9860/jsonrpc');
        expect(input.method).toBe('POST');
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
      const client = new DesktopApiClient({ port: 9860, secret: 'rpc-secret', protocol });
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
    },
  );

  it('prioritizes the observed GitHub release asset and keeps the stable download URL', async () => {
    const url = 'https://github.com/lxgw/kose-font/releases/download/v3.126/Xiaolai-Regular.ttf';
    const finalUrl = 'https://release-assets.githubusercontent.com/asset?sig=example';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (!(input instanceof Request)) throw new Error('Expected a Request');
      const request: unknown = await input.json();
      expect(request).toMatchObject({
        method: 'aria2.addUri',
        params: [[finalUrl, url], { out: 'Xiaolai-Regular.ttf' }],
      });
      if (!request || typeof request !== 'object' || !('id' in request))
        throw new Error('Missing id');
      return Response.json({ jsonrpc: '2.0', id: request.id, result: '1234abcd' });
    });
    const client = new DesktopApiClient({ port: 9860, secret: '' });
    await expect(
      client.addDownload({ url, finalUrl, filename: 'Xiaolai-Regular.ttf' }),
    ).resolves.toEqual({ action: 'added', gid: '1234abcd' });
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
