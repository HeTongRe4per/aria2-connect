import type { DesktopTask } from '@/lib/api';

export type DownloadTaskGroup = 'active' | 'waiting' | 'complete';

export function groupDownloadTasks(tasks: DesktopTask[]): Record<DownloadTaskGroup, DesktopTask[]> {
  return {
    active: tasks.filter(({ status }) => status === 'active'),
    waiting: tasks.filter(({ status }) => status === 'waiting' || status === 'paused'),
    complete: tasks.filter(({ status }) => ['complete', 'error', 'removed'].includes(status)),
  };
}
