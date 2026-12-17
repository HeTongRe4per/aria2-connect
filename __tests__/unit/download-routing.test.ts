import { afterEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { DesktopApiClient } from '@/lib/api';
import { parseConnectionConfig } from '@/lib/schema';
import { createDownloadRouter } from '@/lib/download/routing';

afterEach(() => vi.restoreAllMocks());

describe('download confirmation', () => {
  it('submits once to the chosen server with its configured proxy and the selected directory', async () => {
    const windows = vi.spyOn(browser.windows, 'create').mockResolvedValue(undefined);
    const submit = vi
      .spyOn(DesktopApiClient.prototype, 'addDownload')
      .mockResolvedValue({ action: 'added', gid: 'queued' });
    const router = createDownloadRouter(
      () =>
        parseConnectionConfig({
          secret: 'default-secret',
          servers: [{ host: 'nas', port: 6800, secret: 'nas-secret', proxy: 'http://nas:7890' }],
        }),
      vi.fn(),
    );
    const request = { url: 'https://example.com/download.zip', filename: 'download.zip' };
    const result = router.chooseAndSubmit(request, true);
    const dialog = String(windows.mock.calls[0]?.[0]?.url);
    const id = dialog.split('#')[1];
    const details = await router.handleMessage({ type: 'DOWNLOAD_ROUTE_GET', id }, dialog);
    expect(details).toMatchObject({
      automatic: true,
      servers: [{ proxyAvailable: false }, { label: 'nas:6800', proxyAvailable: true }],
    });
    expect(JSON.stringify(details)).not.toContain('secret');
    const choice = {
      type: 'DOWNLOAD_ROUTE_SEND',
      id,
      server: 1,
      useProxy: true,
      directory: '/downloads',
    };
    expect(router.handleMessage(choice, 'https://example.com')).toBeUndefined();
    expect(submit).not.toHaveBeenCalled();
    await expect(router.handleMessage(choice, dialog)).resolves.toEqual({ ok: true });
    await expect(result).resolves.toEqual({ action: 'added', gid: 'queued' });
    await expect(router.handleMessage(choice, dialog)).resolves.toMatchObject({ ok: false });
    expect(submit).toHaveBeenCalledExactlyOnceWith(request, 'http://nas:7890', '/downloads');
  });

  it('returns an intercepted download to the browser without contacting aria2', async () => {
    const windows = vi.spyOn(browser.windows, 'create').mockResolvedValue(undefined);
    const submit = vi.spyOn(DesktopApiClient.prototype, 'addDownload');
    const router = createDownloadRouter(() => parseConnectionConfig({}), vi.fn());
    const result = router.chooseAndSubmit({ url: 'https://example.com/file.zip' }, true);
    const dialog = String(windows.mock.calls[0]?.[0]?.url);
    await router.handleMessage({ type: 'DOWNLOAD_ROUTE_SKIP', id: dialog.split('#')[1] }, dialog);
    await expect(result).resolves.toMatchObject({ action: 'fallback' });
    expect(submit).not.toHaveBeenCalled();
  });
});
