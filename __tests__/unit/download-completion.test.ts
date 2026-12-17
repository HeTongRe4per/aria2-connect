import { afterEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing';
import { DesktopApiClient } from '@/lib/api';
import { startDownloadBadge } from '@/lib/download/active-badge';
import { parseConnectionConfig } from '@/lib/schema';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  fakeBrowser.reset();
});

describe('download completion notifications', () => {
  it('baselines history and reports a new completion only once across monitor restarts', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    vi.spyOn(browser.alarms, 'create').mockImplementation(() => Promise.resolve());
    vi.spyOn(browser.action, 'setBadgeText').mockResolvedValue(undefined);
    vi.spyOn(browser.action, 'setBadgeBackgroundColor').mockResolvedValue(undefined);
    const notify = vi.spyOn(browser.notifications, 'create').mockResolvedValue(undefined);
    const old = { gid: 'old-gid', name: 'old.zip' };
    const fresh = { gid: 'new-gid', name: 'new.zip' };
    const activity = vi.spyOn(DesktopApiClient.prototype, 'getDownloadActivity').mockResolvedValue({
      count: 1,
      completed: [old],
    });
    const config = async () => parseConnectionConfig({});
    const title = () => 'Download complete';
    const refresh = startDownloadBadge(config, title);
    await vi.waitFor(async () => {
      const history = await browser.storage.local.get('downloadCompletionHistory');
      expect(history.downloadCompletionHistory).toEqual({ '127.0.0.1:6800': ['old-gid'] });
    });
    expect(notify).not.toHaveBeenCalled();

    activity.mockResolvedValue({ count: 0, completed: [fresh, old] });
    await refresh();
    await vi.waitFor(() =>
      expect(notify).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: 'Download complete', message: 'new.zip' }),
      ),
    );
    expect(browser.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' });

    startDownloadBadge(config, title);
    await vi.advanceTimersByTimeAsync(5000);
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
