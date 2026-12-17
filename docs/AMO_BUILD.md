# Firefox review build

This source archive corresponds to the submitted Aria2 Connect package. The extension is written in TypeScript and Vue and bundled with WXT/Vite. Playback libraries are installed from the lockfile and bundled locally; the extension does not download executable code at runtime.

## Reproduce the package

Use Node.js 24.16.0 and pnpm 10.34.1. In the root of this archive, run:

```sh
corepack enable
corepack prepare pnpm@10.34.1 --activate
pnpm install --frozen-lockfile
pnpm zip:firefox
```

The output is `.output/aria2-connect-<version>-firefox-mv3.zip`. Its manifest is at `.output/firefox-mv3/manifest.json`. The source version is recorded in `package.json`. The package uses Manifest V3 and requires Firefox 140 or later on desktop.

## Review the main features

Start aria2 with RPC enabled. In the extension connection settings, enter the host, RPC port (default 6800), and RPC secret configured on that server. Select Test Connection and save the settings.

Download a public file, select the aria2 server in the confirmation dialog, and confirm. Open the extension popup to see the task.
