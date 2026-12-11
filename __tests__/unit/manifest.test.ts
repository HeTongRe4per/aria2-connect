import { describe, expect, it } from 'vitest';
import { buildExtensionManifest } from '@/shared/manifest';

describe('buildExtensionManifest', () => {
  it('uses a single background writer and a private-browsing mode supported by both browsers', () => {
    for (const browser of ['chromium', 'firefox']) {
      expect(buildExtensionManifest(browser).incognito).toBe('spanning');
    }
  });
  it('omits Native Messaging on Chromium', () => {
    const manifest = buildExtensionManifest('chromium');

    expect(manifest.permissions).not.toContain('nativeMessaging');
    expect(manifest.permissions).not.toContain('webRequestBlocking');
  });

  it('keeps a separate unpacked Chromium identity', () => {
    expect(buildExtensionManifest('chromium')).not.toHaveProperty('key');
  });

  it('uses response blocking without Native Messaging on Firefox', () => {
    const manifest = buildExtensionManifest('firefox');

    expect(manifest.permissions).not.toContain('nativeMessaging');
    expect(manifest.permissions).toContain('webRequestBlocking');
    expect(manifest).not.toHaveProperty('key');
  });
  it('declares desktop handoff data through Firefox native consent', () => {
    const manifest = buildExtensionManifest('firefox');
    expect(manifest.browser_specific_settings?.gecko.data_collection_permissions.required).toEqual([
      'browsingActivity',
      'websiteContent',
    ]);
    expect(manifest.browser_specific_settings).not.toHaveProperty('gecko_android');
  });
  it('uses native SVG theming on Firefox and an offscreen color-scheme observer on Chromium', () => {
    const firefox = buildExtensionManifest('firefox');
    const chromium = buildExtensionManifest('chromium');
    expect(firefox.action.default_icon).toBe('icon/icon.svg');
    expect(firefox.permissions).not.toContain('offscreen');
    expect(chromium.action.default_icon).toEqual({ 16: 'icons/16.png', 32: 'icons/32.png' });
    expect(chromium.permissions).toContain('offscreen');
  });

  it('opens the Firefox sidebar only on request (#120)', () => {
    expect(buildExtensionManifest('firefox')).toHaveProperty(
      'sidebar_action.open_at_install',
      false,
    );
  });
});
