import { expect, it } from 'vitest';
import { groupDownloadTasks } from '@/entrypoints/popup/task-groups';

it('keeps active, waiting (including paused), and completed downloads distinct', () => {
  const tasks = ['active', 'waiting', 'paused', 'complete', 'error', 'removed'].map((status) => ({
    gid: status,
    name: status,
    status,
    totalLength: '10',
    completedLength: '0',
    downloadSpeed: '0',
  }));
  const groups = groupDownloadTasks(tasks);
  expect(groups.active.map(({ status }) => status)).toEqual(['active']);
  expect(groups.waiting.map(({ status }) => status)).toEqual(['waiting', 'paused']);
  expect(groups.complete.map(({ status }) => status)).toEqual(['complete', 'error', 'removed']);
});
