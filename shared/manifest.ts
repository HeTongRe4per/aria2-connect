import type { UserManifest } from 'wxt';

import identity from '../browser-identity.json';

export const CHROMIUM_EXTENSION_ID = identity.chromiumId;
export const CHROMIUM_EXTENSION_PUBLIC_KEY = identity.chromiumPublicKey;

const REQUIRED_PERMISSIONS = [
  'downloads',
  'storage',
  'contextMenus',
  'notifications',
  'webRequest',
  'webNavigation',
  'alarms',
  'scripting',
  'declarativeNetRequest',
  'tabs',
] as const;
const FIREFOX_REQUIRED_PERMISSIONS = [
  ...REQUIRED_PERMISSIONS,
  'webRequestBlocking',
  'webRequestFilterResponse',
] as const;
const LOOPBACK_HOST_PERMISSIONS = ['http://127.0.0.1/*', 'http://localhost/*'] as const;
const BROAD_DOWNLOAD_ORIGINS = ['https://*/*', 'http://*/*'] as const;

export function buildExtensionManifest(browser: string, _mode = 'production') {
  const optionalPermissions: UserManifest['optional_permissions'] =
    browser === 'firefox' ? [] : ['downloads.ui'];
  const permissions =
    browser === 'firefox'
      ? [...FIREFOX_REQUIRED_PERMISSIONS]
      : [...REQUIRED_PERMISSIONS, 'sidePanel', 'offscreen'];

  const manifest = {
    ...(browser !== 'firefox' ? { minimum_chrome_version: '132' } : {}),
    // One session writer; private resources remain scoped by native tab/document/store IDs.
    incognito: 'spanning' as const,
    name: '__MSG_ext_name__',
    description: '__MSG_ext_description__',
    default_locale: 'en',
    action: {
      default_title: '__MSG_ext_name__',
      default_icon:
        browser === 'firefox' ? 'icon/icon.svg' : { 16: 'icons/16.png', 32: 'icons/32.png' },
    },
    permissions,
    optional_permissions: optionalPermissions,
    host_permissions: [...LOOPBACK_HOST_PERMISSIONS, ...BROAD_DOWNLOAD_ORIGINS],
    optional_host_permissions: [],
    ...(browser === 'firefox'
      ? {
          // Firefox shows a sidebar with open_at_install on install, and on every
          // extension start (update, re-enable) if it was the last one opened,
          // replacing the sidebar the user had open. It opens on request only (#120).
          sidebar_action: {
            default_panel: 'media.html',
            default_title: 'Aria2 Connect',
            open_at_install: false,
          },
        }
      : { side_panel: { default_path: 'media.html' } }),
    ...(browser === 'firefox'
      ? {
          // Preserve the RPC scheme selected by the user, including plain ws://.
          content_security_policy: { extension_pages: "script-src 'self'; object-src 'self'" },
          browser_specific_settings: {
            gecko: {
              id: 'aria2-connect@local.invalid',
              strict_min_version: '140.0',
              data_collection_permissions: {
                required: ['browsingActivity', 'websiteContent'],
              },
            },
          },
        }
      : {}),
  };
  return manifest satisfies UserManifest;
}
