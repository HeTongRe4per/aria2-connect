import { browser } from 'wxt/browser';
import { DesktopApiClient } from '@/lib/api';
import { aria2Servers, DownloadCompletionHistorySchema, type ConnectionConfig } from '@/lib/schema';
import { NOTIFICATION_ICON } from '@/lib/browser';

const historyKey = 'downloadCompletionHistory';

export function startDownloadBadge(
  config: () => Promise<ConnectionConfig>,
  completionTitle: () => string,
) {
  const alarm = 'aria2-active-downloads';
  let pending = false;
  let refreshAgain = false;
  async function refresh() {
    if (pending) {
      refreshAgain = true;
      return;
    }
    pending = true;
    try {
      const servers = aria2Servers(await config());
      const snapshots = await Promise.all(
        servers.map((server) =>
          new DesktopApiClient(server).getDownloadActivity().catch(() => null),
        ),
      );
      const count = snapshots.reduce((total, snapshot) => total + (snapshot?.count ?? 0), 0);
      await browser.action
        .setBadgeText({ text: count > 99 ? '99+' : count ? String(count) : '' })
        .catch(() => undefined);

      const result = await browser.storage.local.get(historyKey);
      const history = DownloadCompletionHistorySchema.catch({}).parse(result[historyKey]);
      const next: typeof history = {};
      const notifications: string[] = [];
      servers.forEach(({ host, port }, index) => {
        const key = host.toLowerCase() + ':' + port;
        const previous = history[key];
        const snapshot = snapshots[index];
        if (!snapshot) {
          if (previous) next[key] = previous;
          return;
        }
        const finished = new Map(snapshot.completed.map(({ gid, name }) => [gid, name]));
        if (previous) {
          const seen = new Set(previous);
          for (const [gid, name] of finished) {
            if (!seen.has(gid)) notifications.push(name);
          }
        }
        // Baseline an endpoint on its first successful read. Keep recently seen
        // GIDs even if a completed torrent moves from seeding to stopped.
        next[key] = [...new Set([...finished.keys(), ...(previous ?? [])])].slice(0, 200);
      });
      if (JSON.stringify(next) !== JSON.stringify(history))
        await browser.storage.local.set({ [historyKey]: next });
      await Promise.allSettled(
        notifications.map((name) =>
          browser.notifications.create({
            type: 'basic',
            iconUrl: NOTIFICATION_ICON,
            title: completionTitle(),
            message: name,
          }),
        ),
      );
    } catch {
      // The next alarm retries when the browser APIs are available.
    } finally {
      pending = false;
      if (refreshAgain) {
        refreshAgain = false;
        void refresh();
      }
    }
  }
  browser.alarms.onAlarm.addListener((event) => {
    if (event.name === alarm) void refresh();
  });
  void Promise.resolve(browser.alarms.create(alarm, { periodInMinutes: 0.5 })).catch(
    () => undefined,
  );
  void browser.action.setBadgeBackgroundColor({ color: '#7B3ED1' }).catch(() => undefined);
  setInterval(() => void refresh(), 5000);
  void refresh();
  return refresh;
}
