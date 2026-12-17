import { afterEach, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import { DesktopApiClient } from '@/lib/api';
import { DEFAULT_CONNECTION_CONFIG } from '@/lib/schema';
import { changeTaskHistory, historyKey, readCancelledTasks } from '@/lib/download/task-history';

afterEach(() => {
  vi.restoreAllMocks();
  fakeBrowser.reset();
});

it('keeps cancelled tasks after removal and clears only the selected server on success', async () => {
  const server = DEFAULT_CONNECTION_CONFIG;
  const other = { ...server, port: server.port + 1 };
  const task = {
    gid: '1234',
    name: 'file.zip',
    status: 'paused',
    totalLength: '10',
    completedLength: '2',
    downloadSpeed: '0',
  };
  vi.spyOn(DesktopApiClient.prototype, 'getTask').mockResolvedValue(task);
  const remove = vi
    .spyOn(DesktopApiClient.prototype, 'cancelTask')
    .mockResolvedValue({ status: 'ok' });
  const clear = vi
    .spyOn(DesktopApiClient.prototype, 'clearResults')
    .mockResolvedValue({ status: 'ok' });
  remove.mockRejectedValueOnce(new Error('busy'));
  await expect(changeTaskHistory(server, task.gid)).rejects.toThrow('busy');
  expect(await readCancelledTasks(historyKey(server))).toEqual([]);
  await changeTaskHistory(server, task.gid);
  await changeTaskHistory(other, task.gid);
  clear.mockRejectedValueOnce(new Error('busy'));
  await expect(changeTaskHistory(server)).rejects.toThrow('busy');
  expect(await readCancelledTasks(historyKey(server))).toEqual([{ ...task, status: 'removed' }]);
  await changeTaskHistory(server);
  expect(await readCancelledTasks(historyKey(server))).toEqual([]);
  expect(await readCancelledTasks(historyKey(other))).toHaveLength(1);
});
