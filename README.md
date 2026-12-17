# Aria2 Connect

**English** · [简体中文](README.zh-CN.md)

Send browser downloads and direct media files to aria2. Aria2 Connect is a Manifest V3 extension for Chrome, Edge, and Firefox. It talks to the selected aria2 server through its JSON-RPC endpoint at `http://HOST:PORT/jsonrpc`.

> Requires a running aria2 instance with RPC enabled. The extension defaults to `127.0.0.1:6800`. Set a custom RPC port in the extension's connection settings if needed.

## Features

- **Download interception** — Send eligible browser downloads to aria2. Filter by site, file extension, and minimum size. Hold Alt while clicking a link to let the browser handle it once.
- **Per-site rules** — Use hostname patterns such as `*.example.com` to always intercept, always skip, or follow the global settings.
- **Context menu, magnets, and torrents** — Right-click a link, image, audio, or video to send it to aria2. The extension handles magnet links and passes torrent URLs to aria2, which follows its configured torrent behavior.
- **Server and proxy selection** — Save multiple aria2 endpoints and an optional HTTP proxy for each. Before submitting a download, choose the server and whether the task should use its proxy.
- **Download dashboard** — View live speeds and task progress across all hosts or on one server, filter tasks by status, and manage downloads from the list.
- **Toolbar badge and completion notifications** — The badge shows the number of downloading tasks across the configured servers. Newly completed tasks generate system notifications with their names. Existing completed tasks are used as a baseline when the extension first connects to a server.
- **Page media discovery** — Browse the **Sniffer** tab, sidebar, or full-page view to inspect discovered audio and video URLs, preview supported sources, and download direct files. The sniffer also identifies HLS/DASH manifests for discovery and preview.
- **Duplicate notifications and download bar control** — The extension can notify you when it skips a duplicate request. Chromium users can optionally hide the browser's download bar.
- **Appearance and languages** — Choose System, Light, or Dark and one of 10 Material You color schemes. System mode updates open extension pages as the reported color preference changes. The toolbar download glyph also switches between light and dark variants. The interface includes 27 languages.
- **Diagnostics and settings backups** — Record download outcomes in a bounded, sanitized local log with severity filters and export. Import and export extension settings.

## Installation

### Install from Firefox Add-ons

Open the [Aria2 Connect listing](https://addons.mozilla.org/zh-CN/firefox/addon/aria2-connect/) in Firefox, click **Add to Firefox**, and confirm the installation.

### From a build archive

If your distribution includes a build ZIP, extract the archive for your browser and follow the loading steps below. Version `0.1.0` produces `rayburst-connect-0.1.0-chromium-mv3.zip` and `rayburst-connect-0.1.0-firefox-mv3.zip`. The archive filenames use the package's existing build name.

### From Source

From the repository directory, install the locked dependencies and build for your browser:

```bash
pnpm install --frozen-lockfile

# Chrome / Edge
pnpm build

# Firefox
pnpm build:firefox
```

If `pnpm` is unavailable in Windows PowerShell, you can run the pinned version with Node.js and npm:

```powershell
npx.cmd --yes pnpm@10.34.1 install --frozen-lockfile
npx.cmd --yes pnpm@10.34.1 run build:firefox
```

**Chrome / Edge (Chromium 132 or later)**

1. Open `chrome://extensions` or `edge://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `.output/chromium-mv3` or the extracted Chromium build.

**Firefox 140 or later**

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select `.output/firefox-mv3/manifest.json` or the manifest in the extracted Firefox build.

After rebuilding, reload the extension on the same management page. Firefox removes a temporary add-on when the browser restarts.

## Configuration

1. Enable RPC on your aria2 instance with `enable-rpc=true`. Find its `rpc-listen-port` and `rpc-secret`.
2. Open the extension's **Connection** settings. Enter the default server's host, port, and RPC secret, test the connection, and save the configuration.
3. Use **Add server** to add other endpoints. Enter an optional HTTP proxy for each endpoint. For a remote server, `http://127.0.0.1:7890` refers to that server's own loopback interface.
4. Start a download and choose a server in the confirmation window. Select **Use HTTP proxy** if that server has a proxy and the download supports it.

## Usage

1. In **Connection** settings, give each host an optional alias such as “Local” or “NAS”. When submitting a download, choose its destination in the confirmation window.
2. Click the Aria2 Connect toolbar icon to open **Downloads**. With multiple hosts configured, the selector in the upper left defaults to **All hosts**. Select a host by alias or address to see its speeds and task progress.
3. Under **Active**, click **Pause All** to pause downloads. Under **Waiting**, click **Resume All** to resume paused tasks. Both actions apply to the current host selection.
4. Under **Done**, click the **×** next to a completed download to remove its history entry. The downloaded file stays on disk.

To keep the download list open in a separate Firefox tab, copy the extension settings page address into a new tab, replace the final `options.html` with `popup.html`, and open it.

## FAQ

### What happens when I close the confirmation window?

For an intercepted browser download, closing the window or waiting 25 seconds without confirming lets the browser continue the original download. If aria2 rejects the submission before acknowledging it, the browser can also resume. Once aria2 queues the task, any later download failure appears in aria2.

### What does the proxy option cover?

The selection applies to the task's HTTP, HTTPS, or FTP transfer on the selected aria2 server. It leaves the browser's proxy settings and the extension's JSON-RPC connection unchanged. BitTorrent peer traffic and SFTP are outside this option.

### Can this extension download HLS/DASH streams?

The extension can identify playlist URLs and preview compatible sources. Direct files can be submitted to aria2. HLS/DASH stream processing, track merging, and browser recording require a separate media engine.

### Why does the extension need site access?

The extension looks at requests and media sources on sites you visit so it can intercept eligible downloads and discover downloadable resources. It sends the selected URL and supported request metadata to the chosen aria2 endpoint. Cookie and authorization headers are omitted from aria2 submissions. Preview requests go to the media source. Remote RPC uses HTTP.

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) `>=24.16.0 <27`
- [pnpm](https://pnpm.io/) `10.34.1` (project-pinned version)
- aria2 running with JSON-RPC enabled

### Setup

```bash
# Install dependencies
pnpm install --frozen-lockfile

# Start the development server with hot reload
pnpm dev

# WXT launches Chrome with the extension in a persistent development profile.

# Build for production
pnpm build

# Create a local build ZIP
pnpm zip
```

### Project Structure

```
aria2-connect/
├── entrypoints/                # Extension entry points
│   ├── background.ts           #   Service worker — orchestrator wiring, listeners
│   ├── content.ts              #   Protocol links, media discovery and player controls
│   ├── media/App.vue           #   Media sidebar and full-page workspace
│   ├── download-route/         #   Server and proxy confirmation window
│   ├── toolbar-theme/          #   Chromium color-scheme observer
│   ├── popup/App.vue           #   Browser action popup — status, speed, task dashboard
│   └── options/App.vue         #   Full-page settings — one staged-snapshot state model
├── lib/                        # Core logic
│   ├── schema.ts               #   Zod schemas — single source of types + defaults
│   ├── storage.ts              #   Schema-validated browser.storage access
│   ├── api.ts                  #   aria2 JSON-RPC client and error handling
│   ├── browser.ts              #   Permissions, context menu, webRequest helpers
│   ├── backup.ts               #   Settings backup import/export
│   ├── diagnostics.ts          #   Sanitized, serialized diagnostic journal
│   ├── download/               #   Interception, routing, badge, and completion notifications
│   └── media/                  #   Page media discovery, catalogue, preview, and direct file submission
├── shared/                     # Shared UI infrastructure
│   ├── i18n/                   #   Runtime i18n engine + virtual:locales loader
│   └── theme.ts                #   M3 color system — bootstrap, CSS vars, Naive UI
├── __tests__/                  # Behavior-level unit + integration tests
├── public/_locales/            # Extension message bundles for 27 languages
└── .github/workflows/ci.yml   # CI: compile → test → lint → i18n → format → build
```

### Scripts

| Command              | Description                                             |
| -------------------- | ------------------------------------------------------- |
| `pnpm dev`           | Build the Chrome development extension with hot reload  |
| `pnpm dev:firefox`   | Build the Firefox development extension with hot reload |
| `pnpm build`         | Production build → `.output/chromium-mv3/`              |
| `pnpm build:firefox` | Production build → `.output/firefox-mv3/`               |
| `pnpm zip`           | Package the Chromium build as a ZIP                     |
| `pnpm zip:firefox`   | Package the Firefox build as a ZIP                      |
| `pnpm zip:all`       | Package both Chrome and Firefox builds                  |
| `pnpm test`          | Run all unit and integration tests                      |
| `pnpm test:watch`    | Run tests in watch mode                                 |
| `pnpm compile`       | Type-check the extension and end-to-end tests           |
| `pnpm lint`          | ESLint (flat config, Vue 3 + TypeScript)                |
| `pnpm lint:i18n`     | Validate i18n key consistency across all locales        |
| `pnpm format`        | Auto-format all files with Prettier                     |
| `pnpm format:check`  | Verify formatting without writing                       |

### Testing

Tests run on Vitest with WXT’s `fakeBrowser` polyfill for extension APIs. Run the full suite before committing:

```bash
pnpm format:check && pnpm lint && pnpm compile && pnpm test && pnpm build
```

### Test Site

A self-contained static page for manually verifying download interception:

```bash
npx serve test-site -p 3001
```

Use the test page to try direct links, torrent URLs, magnet links, and browser-only URL schemes such as `blob:` and `data:`.

## Contributing

PRs and issues are welcome! Before submitting:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Ensure all quality gates pass (`pnpm format:check && pnpm lint && pnpm compile && pnpm test`)
4. Commit your changes (`git commit -m 'feat: add amazing feature'`)
5. Push to the branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

## Sponsor

[Support the upstream author](https://github.com/AnInsomniacy/AnInsomniacy/blob/main/SPONSOR.md).

## Acknowledgments

Aria2 Connect is based on [Rayburst Connect](https://github.com/AnInsomniacy/rayburst-connect). OpenAI Codex assisted with the aria2 integration and subsequent extension changes.

## License

[MIT](LICENSE)
