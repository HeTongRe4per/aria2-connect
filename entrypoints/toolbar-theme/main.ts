import { browser } from 'wxt/browser';

const scheme = window.matchMedia('(prefers-color-scheme: dark)');
function reportScheme() {
  void browser.runtime
    .sendMessage({ type: 'TOOLBAR_THEME', dark: scheme.matches })
    .catch(() => undefined);
}
scheme.addEventListener('change', reportScheme);
reportScheme();
