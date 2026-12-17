# Privacy Policy for Aria2 Connect

Last updated December 11, 2026.

Aria2 Connect is a browser extension that discovers downloadable resources and sends selected downloads to an aria2 server you configure.

## Data the extension handles

The extension reads download URLs, filenames, page and tab information, and selected request and response metadata to apply download rules and discover media. The Sniffer can show discovered URLs and preview compatible sources. Website access supports these features, and site rules let you control which sites the extension handles.

The extension also reads task names, progress, transfer speeds, and status from your configured aria2 servers. It uses that information to display the download list and toolbar badge and to show completion notifications. A completion notification can include the task name.

## Where data goes

- **Your aria2 server.** When you confirm a download, the extension sends the full download URL, including any query parameters, and a filename when available. For HTTP and HTTPS downloads it may send the referrer, user agent, and the `Accept` and `Accept-Language` headers. If you choose a proxy for the task, it sends the proxy setting to that server as well. It does not forward browser cookies or website `Authorization` headers to aria2.
- **RPC authentication.** The extension sends the configured RPC secret, if present, to the corresponding server when submitting or controlling downloads, testing the connection, or checking transfer status. The current version uses HTTP for JSON-RPC, including when you configure a remote server. The download proxy option applies to the transfer performed by aria2 and does not encrypt the RPC connection.
- **Download and preview sources.** aria2 contacts the download source directly or through the proxy selected for that task. When you preview media, the browser contacts the media source. Those sites and any proxy you configure handle requests under their own policies.

## Storage and retention

- The browser's local extension storage keeps your connection settings, including RPC secrets and proxy addresses, along with your download preferences, site rules, appearance, and diagnostic settings. The extension also keeps a bounded list of completed task IDs per server to avoid repeating completion notifications.
- Discovered resources and selected request metadata are kept temporarily in browser session storage. Inactive media entries expire after 30 minutes. Restarting the browser or reloading the extension clears session storage.
- Diagnostic logs are stored locally with a configurable limit. The extension strips credentials, query strings, and fragments from logged HTTP and HTTPS URLs. Logs can still contain filenames, hostnames, and URL paths.
- Exported settings backups include configured server details, RPC secrets, and proxy settings. The extension saves backups and diagnostic exports as local files when you request them.

You can change site rules and server settings, clear the diagnostic log, reset preferences, or uninstall the extension. Uninstalling removes the extension's browser storage. It does not delete files or tasks held by aria2 or files you previously exported.

## Permissions

Download and context-menu permissions let the extension detect and offer to send downloads. Website and request permissions let it apply site rules and identify downloadable resources. Tab, navigation, and background scheduling permissions help keep the media list and task status current. Storage keeps your settings, and notification access lets the extension show download-related messages.

## Data use

The extension uses this data to provide download and media features. It does not send analytics or advertising data to the maintainer or operate a developer-hosted download service. If you choose to share a diagnostic export or a settings backup, the recipient can read the information in that file.

## Contact and changes

For privacy questions, contact the maintainer through the [Aria2 Connect repository](https://github.com/HeTongRe4per/aria2-connect). Updates to this policy are published in that repository with a revised date.
