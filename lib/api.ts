import ky, { HTTPError, NetworkError, TimeoutError, type KyInstance } from 'ky';
import { z } from '@/lib/validation';
import type { ConnectionConfig, DesktopIdentity, DesktopProduct, DesktopProtocol } from './schema';
import { DEFAULT_API_HOST } from './schema';
import type { AddDownloadRequest, AddDownloadResponse } from './download/contracts';
import {
  type MediaCapabilitiesSchema,
  type MediaProbeSchema,
  type MediaSubmitResponseSchema,
  type MediaCancelResponseSchema,
  type MediaProbeRequest,
  type MediaSubmitRequest,
} from './media/contracts';

z.config({ jitless: true });

// ─── Timing ─────────────────────────────────────────────

/** Short timeout for local reachability checks. */
export const API_CONNECTIVITY_TIMEOUT_MS = 500;
/** Timeout for API requests that perform real work. */
export const API_REQUEST_TIMEOUT_MS = 5000;
export const API_HANDOFF_TIMEOUT_MS = API_REQUEST_TIMEOUT_MS;
/** Retry attempts for failed API calls. */

// ─── Errors ─────────────────────────────────────────────

/** API communication error. Subclasses classify the failure mode. */
class ApiError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class ApiUnreachableError extends ApiError {
  constructor(cause?: unknown) {
    super('Cannot connect to aria2 JSON-RPC', cause);
    this.name = 'ApiUnreachableError';
  }
}

export class ApiAuthError extends ApiError {
  constructor(cause?: unknown) {
    super('HTTP 401 Unauthorized: API secret is incorrect', cause);
    this.name = 'ApiAuthError';
  }
}

export class ApiCompatibilityError extends ApiError {
  constructor(
    public readonly version: string | null = null,
    cause?: unknown,
  ) {
    super('The endpoint does not speak aria2 JSON-RPC', cause);
    this.name = 'ApiCompatibilityError';
  }
}

export class ApiTimeoutError extends ApiError {
  constructor(timeoutMs: number) {
    super(`API call timed out after ${timeoutMs}ms`);
    this.name = 'ApiTimeoutError';
  }
}

export class ApiEngineError extends ApiError {
  constructor(public readonly code: 'engine_starting' | 'engine_unavailable') {
    super(
      code === 'engine_starting' ? 'Rayburst engine is starting' : 'Rayburst engine is unavailable',
    );
    this.name = code === 'engine_starting' ? 'ApiEngineStartingError' : 'ApiEngineUnavailableError';
  }
}

export class MediaApiError extends ApiError {
  constructor(public readonly code: string) {
    super('Media request failed');
    this.name = 'MediaApiError';
  }
}

// ─── Response Schemas ───────────────────────────────────
// Validate the fields consumed by the extension at the HTTP boundary.

const StatResponseSchema = z.object({
  downloadSpeed: z.string(),
  uploadSpeed: z.string(),
  numActive: z.string(),
  numWaiting: z.string(),
  numStopped: z.string(),
  numStoppedTotal: z.string(),
});

const DesktopTaskSchema = z.object({
  gid: z.string(),
  name: z.string(),
  status: z.string(),
  totalLength: z.string(),
  completedLength: z.string(),
  downloadSpeed: z.string(),
  errorMessage: z.string().optional(),
});

const RpcResponseSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.string(),
  result: z.unknown(),
  error: z.object({ message: z.string() }).optional(),
});

const RpcTaskSchema = DesktopTaskSchema.omit({ name: true }).extend({
  files: z
    .array(
      z.object({
        path: z.string().optional(),
        uris: z.array(z.object({ uri: z.string() })).optional(),
      }),
    )
    .optional(),
  bittorrent: z.object({ info: z.object({ name: z.string() }).optional() }).optional(),
});

function taskName(task: Pick<z.output<typeof RpcTaskSchema>, 'gid' | 'files' | 'bittorrent'>) {
  const file = task.files?.[0];
  return (
    task.bittorrent?.info?.name ||
    file?.path?.split(/[\\/]/).pop() ||
    file?.uris?.[0]?.uri ||
    task.gid
  );
}

export type { DesktopIdentity, DesktopProduct, DesktopProtocol };
export type PingResponse = Omit<DesktopIdentity, 'protocol'>;
export type StatResponse = z.output<typeof StatResponseSchema>;
export type DesktopTask = z.output<typeof DesktopTaskSchema>;
export type TasksResponse = { stat: StatResponse; tasks: DesktopTask[] };
type ActionResponse = { status: 'ok' };

// ─── Client ─────────────────────────────────────────────

/** A connection whose host defaults to this computer. */
export type DesktopConnection = Omit<ConnectionConfig, 'host'> & { host?: string };

type SocketRequest = {
  payload: string;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
};

function connectRpcSocket(url: string) {
  const socket = new WebSocket(url);
  const requests = new Map<string, SocketRequest>();
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let open = false;

  function close(reason = new ApiUnreachableError()) {
    if (rpcSockets.get(url) === connection) rpcSockets.delete(url);
    clearTimeout(idleTimer);
    socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
    for (const request of requests.values()) request.reject(reason);
    requests.clear();
    socket.close();
  }

  function send(request: SocketRequest) {
    try {
      socket.send(request.payload);
    } catch {
      close();
    }
  }

  const connection = {
    async request(id: string, payload: string): Promise<unknown> {
      clearTimeout(idleTimer);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await new Promise<unknown>((resolve, reject) => {
          const request = { payload, resolve, reject };
          requests.set(id, request);
          timer = setTimeout(() => {
            reject(new ApiTimeoutError(API_REQUEST_TIMEOUT_MS));
            if (!open || requests.size === 1) close();
          }, API_REQUEST_TIMEOUT_MS);
          if (open) send(request);
        });
      } finally {
        clearTimeout(timer);
        requests.delete(id);
        if (!requests.size && rpcSockets.get(url) === connection)
          idleTimer = setTimeout(() => close(), 30000);
      }
    },
  };
  socket.onopen = () => {
    open = true;
    for (const request of requests.values()) send(request);
  };
  socket.onerror = socket.onclose = () => close();
  socket.onmessage = (event) => {
    try {
      const reply: unknown = JSON.parse(event.data);
      if (reply && typeof reply === 'object' && 'id' in reply && typeof reply.id === 'string')
        requests.get(reply.id)?.resolve(reply);
    } catch {
      close(new ApiCompatibilityError());
    }
  };
  return connection;
}

const rpcSockets = new Map<string, ReturnType<typeof connectRpcSocket>>();

function websocketRpc(url: string, id: string, payload: string): Promise<unknown> {
  let connection = rpcSockets.get(url);
  if (!connection) {
    connection = connectRpcSocket(url);
    rpcSockets.set(url, connection);
  }
  return connection.request(id, payload);
}

export class DesktopApiClient {
  private config: ConnectionConfig;
  private http: KyInstance;

  /** `onIdentify` hears every desktop that answered a readiness check or a handoff. */
  constructor(
    config: DesktopConnection,
    private readonly onIdentify?: (desktop: DesktopIdentity) => void,
  ) {
    this.config = { ...config, host: config.host || DEFAULT_API_HOST };
    this.http = this.createHttpClient();
  }

  /** Update config at runtime (e.g. when the user changes the port). */
  updateConfig(config: DesktopConnection): void {
    this.config = { ...config, host: config.host || DEFAULT_API_HOST };
    this.http = this.createHttpClient();
  }

  private createHttpClient(): KyInstance {
    return ky.create({
      prefix: `${this.config.protocol ?? 'http'}://${this.config.host}:${this.config.port}`,
      credentials: 'omit',
      cache: 'no-store',
      timeout: API_REQUEST_TIMEOUT_MS,
      retry: 0,
    });
  }

  private async rpc<T>(method: string, schema: z.ZodType<T>, params: unknown[] = []): Promise<T> {
    const id = crypto.randomUUID();
    try {
      const request = {
        jsonrpc: '2.0',
        id,
        method: 'aria2.' + method,
        params: this.config.secret ? ['token:' + this.config.secret, ...params] : params,
      };
      const protocol = this.config.protocol ?? 'http';
      let raw: unknown;
      if (protocol === 'ws' || protocol === 'wss') {
        raw = await websocketRpc(
          protocol + '://' + this.config.host + ':' + this.config.port + '/jsonrpc',
          id,
          JSON.stringify(request),
        );
      } else {
        const response = await this.http('jsonrpc', {
          method: 'POST',
          json: request,
          retry: 0,
          redirect: 'error',
          throwHttpErrors: false,
        });
        if (response.status === 401 || response.status === 403) throw new ApiAuthError();
        raw = await response.json();
        if (!response.ok && !RpcResponseSchema.safeParse(raw).data?.error)
          throw new ApiCompatibilityError();
      }
      const reply = RpcResponseSchema.parse(raw);
      if (reply.id !== id) throw new ApiCompatibilityError();
      if (reply.error) {
        if (/unauthorized/i.test(reply.error.message)) throw new ApiAuthError();
        throw new ApiError('aria2 rejected ' + method);
      }
      return schema.parse(reply.result);
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError)
        throw new ApiCompatibilityError(null, error);
      if (error instanceof TypeError) throw new ApiUnreachableError(error);
      throw normalizeApiError(error, method, API_REQUEST_TIMEOUT_MS);
    }
  }

  async ping(): Promise<PingResponse> {
    const { version } = await this.rpc('getVersion', z.object({ version: z.string().min(1) }));
    return { product: 'aria2', version };
  }

  async getDownloadActivity() {
    const fields = ['gid', 'status', 'totalLength', 'completedLength', 'files', 'bittorrent'];
    const list = z.array(RpcTaskSchema.omit({ downloadSpeed: true }));
    const [active, stopped] = await Promise.all([
      this.rpc('tellActive', list, [fields]),
      this.rpc('tellStopped', list, [-1, 100, fields]),
    ]);
    const downloading = active.filter(
      ({ totalLength, completedLength }) =>
        Number(totalLength) === 0 || Number(completedLength) < Number(totalLength),
    );
    return {
      count: downloading.length,
      completed: [
        ...active.filter((task) => task.bittorrent && !downloading.includes(task)),
        ...stopped.filter((task) => task.status === 'complete'),
      ].map((task) => ({ gid: task.gid, name: taskName(task) })),
    };
  }

  getStat(): Promise<StatResponse> {
    return this.rpc('getGlobalStat', StatResponseSchema);
  }

  async downloadProtocol(_product: DesktopProduct): Promise<DesktopProtocol> {
    return 3;
  }

  async addDownload(
    request: AddDownloadRequest,
    proxy?: string,
    directory?: string,
  ): Promise<AddDownloadResponse> {
    const url = URL.parse(request.url);
    if (!url || !['http:', 'https:', 'ftp:', 'sftp:', 'magnet:'].includes(url.protocol))
      return { action: 'fallback', reason: 'unsupported-scheme' };

    const options: Record<string, string | string[]> = {};
    if (directory) options.dir = directory;
    if (proxy !== undefined && ['http:', 'https:', 'ftp:'].includes(url.protocol)) {
      options['all-proxy'] = proxy;
      options['http-proxy'] = '';
      options['https-proxy'] = '';
      options['ftp-proxy'] = '';
      if (proxy) options['no-proxy'] = '';
    }
    const filename = request.filename?.split(/[\\/]/).pop();
    // Let aria2 identify torrent metadata from the URL or response.
    if (
      filename &&
      filename !== '.' &&
      filename !== '..' &&
      Array.from(filename).every((char) => char.charCodeAt(0) >= 32) &&
      url.protocol !== 'magnet:'
    )
      options.out = filename;
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      const headers = request.requestHeaders?.filter(
        ({ name, value }) =>
          ['accept', 'accept-language'].includes(name.toLowerCase()) && !/[\r\n]/.test(value),
      );
      if (headers?.length) options.header = headers.map(({ name, value }) => name + ': ' + value);
      if (request.userAgent && !/[\r\n]/.test(request.userAgent))
        options['user-agent'] = request.userAgent;
      if (request.referer && !/[\r\n]/.test(request.referer)) options.referer = request.referer;
    }
    const uris = [url.href];
    const finalUrl = request.finalUrl ? URL.parse(request.finalUrl) : null;
    // Prefer the browser's observed asset URL. Keep the stable entry URL for retries.
    if (
      url.origin === 'https://github.com' &&
      /^\/[^/]+\/[^/]+\/releases\/download\/[^/]+\/.+/.test(url.pathname) &&
      finalUrl?.origin === 'https://release-assets.githubusercontent.com' &&
      !finalUrl.username &&
      !finalUrl.password
    )
      uris.unshift(finalUrl.href);
    const gid = await this.rpc('addUri', z.string().min(1), [uris, options]);
    return { action: 'added', gid };
  }

  async getTasks(): Promise<TasksResponse> {
    const keys = Object.keys(RpcTaskSchema.shape);
    const list = z.array(RpcTaskSchema);
    const [stat, active, waiting, stopped] = await Promise.all([
      this.getStat(),
      this.rpc('tellActive', list, [keys]),
      this.rpc('tellWaiting', list, [0, 100, keys]),
      this.rpc('tellStopped', list, [-1, 100, keys]),
    ]);
    const tasks = new Map<string, DesktopTask>();
    for (const task of [...stopped, ...waiting, ...active]) {
      tasks.set(task.gid, { ...task, name: taskName(task) });
    }
    return { stat, tasks: [...tasks.values()].reverse() };
  }

  private async control(method: string, params: unknown[] = []): Promise<ActionResponse> {
    await this.rpc(method, z.string().min(1), params);
    return { status: 'ok' };
  }

  async getTask(gid: string): Promise<DesktopTask> {
    const task = await this.rpc('tellStatus', RpcTaskSchema, [
      gid,
      Object.keys(RpcTaskSchema.shape),
    ]);
    return { ...task, name: taskName(task) };
  }

  cancelTask(gid: string): Promise<ActionResponse> {
    return this.control('remove', [gid]);
  }

  removeResult(gid: string): Promise<ActionResponse> {
    return this.control('removeDownloadResult', [gid]);
  }

  clearResults(): Promise<ActionResponse> {
    return this.control('purgeDownloadResult');
  }

  pauseTask(gid: string): Promise<ActionResponse> {
    return this.control('pause', [gid]);
  }

  resumeTask(gid: string): Promise<ActionResponse> {
    return this.control('unpause', [gid]);
  }

  pauseAll(): Promise<ActionResponse> {
    return this.control('pauseAll');
  }

  resumeAll(): Promise<ActionResponse> {
    return this.control('unpauseAll');
  }

  async checkReady(): Promise<boolean> {
    const identity = await this.ping();
    this.onIdentify?.({ ...identity, protocol: 3 });
    return true;
  }

  // These operations require a media engine. Keep the local discovery protocol
  // intact, but reject media-engine commands without sending them to aria2.
  async createCapture(_id: string): Promise<{ id: string }> {
    throw new MediaApiError('unsupported_source');
  }

  async appendCapture(
    _id: string,
    _stream: number,
    _offset: number,
    _bytes: Uint8Array<ArrayBuffer>,
  ): Promise<{ offset: number }> {
    throw new MediaApiError('unsupported_source');
  }

  async discardCapture(_id: string): Promise<{ id: string }> {
    throw new MediaApiError('unsupported_source');
  }

  async sealCapture(
    _id: string,
  ): Promise<{ id: string; streams: { stream: number; size: number }[] }> {
    throw new MediaApiError('unsupported_source');
  }

  captureResource(
    _id: string,
    _stream: number,
  ): { url: string; headers: { name: string; value: string }[] } {
    throw new MediaApiError('unsupported_source');
  }

  async mediaCapabilities(): Promise<z.output<typeof MediaCapabilitiesSchema>> {
    throw new MediaApiError('unsupported_source');
  }

  async createMediaProbe(_request: MediaProbeRequest): Promise<z.output<typeof MediaProbeSchema>> {
    throw new MediaApiError('unsupported_source');
  }

  async getMediaProbe(_id: string): Promise<z.output<typeof MediaProbeSchema>> {
    throw new MediaApiError('unsupported_source');
  }

  async submitMediaProbe(
    _id: string,
    _request: MediaSubmitRequest,
  ): Promise<z.output<typeof MediaSubmitResponseSchema>> {
    throw new MediaApiError('unsupported_source');
  }

  async cancelMediaProbe(_id: string): Promise<z.output<typeof MediaCancelResponseSchema>> {
    throw new MediaApiError('unsupported_source');
  }

  /** Whether the desktop app answers at all, ready or not. */
  async isRunning(): Promise<boolean> {
    try {
      await this.ping();
      return true;
    } catch {
      return false;
    }
  }

  async isReady(): Promise<boolean> {
    try {
      return await this.checkReady();
    } catch {
      return false;
    }
  }
}

/**
 * Classify a transport-level failure into the extension's error taxonomy.
 * This is the ONLY place errors are classified — downstream code uses
 * `instanceof` exclusively.
 */
function normalizeApiError(error: unknown, label: string, timeoutMs: number): unknown {
  if (error instanceof HTTPError) {
    if (error.response.status === 401) return new ApiAuthError(error);
    const engine = z
      .object({ error: z.enum(['engine_starting', 'engine_unavailable']) })
      .safeParse(error.data);
    if (error.response.status === 503 && engine.success)
      return new ApiEngineError(engine.data.error);
    const detail =
      typeof error.data === 'string' && error.data ? ` — ${error.data.slice(0, 200)}` : '';
    return new ApiError(`${label} failed: HTTP ${error.response.status}${detail}`, error);
  }
  if (error instanceof TimeoutError) return new ApiTimeoutError(timeoutMs);
  if (error instanceof NetworkError) return new ApiUnreachableError(error);
  return error;
}

// ─── Connection Check ───────────────────────────────────

export type ConnectionStatus = 'connected' | 'disconnected';

type ConnectionResult =
  | ({ status: 'connected'; stat: StatResponse } & DesktopIdentity)
  | { status: 'disconnected'; version: string | null; error: string };

/**
 * Verify product identity, authentication and the supported download contract.
 */
export async function checkConnection(
  client: Pick<DesktopApiClient, 'ping' | 'getStat' | 'downloadProtocol'>,
): Promise<ConnectionResult> {
  let version: string | null = null;
  try {
    const desktop = await client.ping();
    version = desktop.version;
    const stat = await client.getStat();
    const protocol = await client.downloadProtocol(desktop.product);
    return { status: 'connected', ...desktop, protocol, stat };
  } catch (error) {
    return {
      status: 'disconnected',
      version: error instanceof ApiCompatibilityError ? (error.version ?? version) : version,
      error: error instanceof Error ? error.name : 'UnknownError',
    };
  }
}
