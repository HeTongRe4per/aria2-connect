import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing';
import { DesktopApiClient, MediaApiError } from '@/lib/api';
import { submissionContext } from '@/lib/media/request-context';
import { parseDownloadSettings } from '@/lib/schema';
import { mediaCandidate } from '../fixtures/media';

beforeEach(() => {
  fakeBrowser.reset();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('stock aria2 media boundary', () => {
  it('rejects media probes without sending a request', async () => {
    const client = new DesktopApiClient({ port: 9860, secret: 'secret' });
    const fetch = vi.spyOn(globalThis, 'fetch');
    await expect(client.mediaCapabilities()).rejects.toBeInstanceOf(MediaApiError);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('source cookie context', () => {
  it('uses captured cookies without querying a different browser context', async () => {
    const getStores = vi.spyOn(browser.cookies, 'getAllCookieStores');
    const candidate = mediaCandidate({
      context: {
        url: 'https://cdn.example.com/master.m3u8?token=secret',
        capturedAt: Date.now(),
        headers: [{ name: 'cookie', value: 'captured=source-tab' }],
      },
    });
    const context = await submissionContext(
      candidate,
      parseDownloadSettings({ forwardCookies: true }),
    );
    expect(context.headers).toContainEqual({ name: 'cookie', value: 'captured=source-tab' });
    expect(getStores).not.toHaveBeenCalled();
  });
});
