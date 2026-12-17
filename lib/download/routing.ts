import { browser } from 'wxt/browser';
import { ApiAuthError, DesktopApiClient } from '@/lib/api';
import { endpointKey, aria2Servers, type ConnectionConfig } from '@/lib/schema';
import type { AddDownloadRequest, AddDownloadResponse } from '@/lib/download/contracts';
import { z } from '@/lib/validation';

const messageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('DOWNLOAD_ROUTE_GET'), id: z.uuid() }),
  z.object({ type: z.literal('DOWNLOAD_ROUTE_SKIP'), id: z.uuid() }),
  z.object({
    type: z.literal('DOWNLOAD_ROUTE_SEND'),
    id: z.uuid(),
    server: z.number().int().nonnegative(),
    useProxy: z.boolean(),
    directory: z
      .string()
      .trim()
      .regex(/^\P{Cc}*$/u)
      .optional(),
  }),
]);
const confirmationMs = 25_000;
const dialogUrl = () => browser.runtime.getURL('/download-route.html');

export function createDownloadRouter(config: () => ConnectionConfig, onQueued: () => void) {
  type Pending = {
    request: AddDownloadRequest;
    servers: ReturnType<typeof aria2Servers>;
    automatic: boolean;
    proxySupported: boolean;
    windowId?: number;
    finish: (result: AddDownloadResponse) => void;
  };
  const pending = new Map<string, Pending>();

  function chooseAndSubmit(
    request: AddDownloadRequest,
    automatic: boolean,
  ): Promise<AddDownloadResponse> {
    const id = crypto.randomUUID();
    const servers = aria2Servers(config());
    return new Promise((resolve) => {
      const finish = (result: AddDownloadResponse) => {
        pending.delete(id);
        clearTimeout(timer);
        resolve(result);
      };
      const timer = setTimeout(() => {
        if (pending.has(id)) finish({ action: 'fallback', reason: 'confirmation-expired' });
      }, confirmationMs);
      const entry = {
        request,
        servers,
        automatic,
        proxySupported: ['http:', 'https:', 'ftp:'].includes(
          URL.parse(request.url)?.protocol ?? '',
        ),
        finish,
      } satisfies Pending;
      pending.set(id, entry);
      void browser.windows
        .create({ url: dialogUrl() + '#' + id, type: 'popup', width: 460, height: 256 })
        .then(
          (window) => {
            const active = pending.get(id);
            if (active) active.windowId = window?.id;
          },
          () => finish({ action: 'fallback', reason: 'confirmation-unavailable' }),
        );
    });
  }

  browser.windows.onRemoved.addListener((windowId) => {
    for (const entry of pending.values()) {
      if (entry.windowId === windowId) entry.finish({ action: 'cancelled' });
    }
  });

  function handleMessage(value: unknown, senderUrl?: string) {
    const parsed = messageSchema.safeParse(value);
    if (!parsed.success || senderUrl?.split('#')[0] !== dialogUrl()) return undefined;
    return handle(parsed.data);
  }

  async function handle(message: z.output<typeof messageSchema>) {
    const entry = pending.get(message.id);
    if (!entry) return { ok: false, error: 'route_expired' };
    if (message.type === 'DOWNLOAD_ROUTE_GET') {
      const url = URL.parse(entry.request.url);
      return {
        ok: true,
        automatic: entry.automatic,
        name: entry.request.filename || url?.hostname || url?.protocol || '',
        servers: entry.servers.map((server) => ({
          label: server.alias || endpointKey(server),
          proxyAvailable: entry.proxySupported && Boolean(server.proxy),
        })),
      };
    }
    if (message.type === 'DOWNLOAD_ROUTE_SKIP') {
      entry.finish({ action: 'fallback', reason: 'confirmation-dismissed' });
      return { ok: true };
    }
    const server = entry.servers[message.server];
    if (!server || (message.useProxy && (!entry.proxySupported || !server.proxy)))
      return { ok: false, error: 'route_invalid' };
    // Claim the decision exactly once, even if the user closes the window during RPC.
    pending.delete(message.id);
    try {
      const result = await new DesktopApiClient(server).addDownload(
        entry.request,
        message.useProxy ? server.proxy : '',
        message.directory,
      );
      entry.finish(result);
      if (result.action !== 'added') return { ok: false, error: 'route_failed' };
      onQueued();
      return { ok: true };
    } catch (error) {
      entry.finish({ action: 'fallback', reason: 'server-rejected' });
      return { ok: false, error: error instanceof ApiAuthError ? 'route_auth' : 'route_failed' };
    }
  }

  return { chooseAndSubmit, handleMessage };
}
