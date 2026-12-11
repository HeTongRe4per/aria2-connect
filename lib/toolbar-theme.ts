import { browser } from 'wxt/browser';

const documentPath = '/toolbar-theme.html';
const iconPaths = { 16: 'icons/16.png', 32: 'icons/32.png' };

async function whiteIcon(size: number, path: string) {
  const response = await fetch(new URL(path, browser.runtime.getURL(documentPath)));
  const bitmap = await createImageBitmap(await response.blob());
  try {
    const ctx = new OffscreenCanvas(size, size).getContext('2d');
    if (!ctx) throw new Error('Toolbar icon canvas unavailable');
    ctx.drawImage(bitmap, 0, 0, size, size);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    return ctx.getImageData(0, 0, size, size);
  } finally {
    bitmap.close();
  }
}

export function startToolbarTheme() {
  const documentUrl = browser.runtime.getURL(documentPath);
  let generation = 0;
  browser.runtime.onMessage.addListener((message: unknown, sender) => {
    if (
      sender.url !== documentUrl ||
      !message ||
      typeof message !== 'object' ||
      !('type' in message) ||
      message.type !== 'TOOLBAR_THEME' ||
      !('dark' in message) ||
      typeof message.dark !== 'boolean'
    )
      return;
    const version = ++generation;
    const dark = message.dark;
    void (async () => {
      const imageData = dark
        ? {
            16: await whiteIcon(16, iconPaths[16]),
            32: await whiteIcon(32, iconPaths[32]),
          }
        : null;
      if (version !== generation) return;
      await browser.action.setIcon(imageData ? { imageData } : { path: iconPaths });
    })().catch(() => undefined);
  });

  void (async () => {
    const contexts = await browser.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [documentUrl],
    });
    if (!contexts.length) {
      await browser.offscreen.createDocument({
        url: documentPath.slice(1),
        reasons: ['MATCH_MEDIA'],
        justification: 'Update the toolbar icon when the browser-reported color scheme changes.',
      });
    }
  })().catch(() => undefined);
}
