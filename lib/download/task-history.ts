import { browser } from 'wxt/browser';
import { endpointKey, CancelledTaskSchema, type ConnectionConfig } from '@/lib/schema';
import { DesktopApiClient } from '@/lib/api';

export function historyKey(config: Pick<ConnectionConfig, 'host' | 'port' | 'protocol'>): string {
  return 'cancelledTasks:' + endpointKey(config);
}

export async function readCancelledTasks(key: string) {
  const data = await browser.storage.local.get(key);
  const parsed = CancelledTaskSchema.array().safeParse(data[key]);
  return parsed.success ? parsed.data : [];
}

export async function changeTaskHistory(config: ConnectionConfig, gid?: string) {
  const key = historyKey(config);
  const client = new DesktopApiClient(config);
  return navigator.locks.request(key, async () => {
    if (gid === undefined) {
      await client.clearResults();
      await browser.storage.local.remove(key);
    } else {
      const task = await client.getTask(gid);
      if (task.status !== 'paused') return { ok: false };
      const record = CancelledTaskSchema.parse({ ...task, status: 'removed', downloadSpeed: '0' });
      const history = await readCancelledTasks(key);
      await client.cancelTask(gid);
      await browser.storage.local.set({
        [key]: [record, ...history.filter((row) => row.gid !== gid)],
      });
    }
    return { ok: true };
  });
}
