import { createApp, nextTick } from 'vue';
import { afterEach, expect, it, vi } from 'vitest';
import { useAppTheme } from '@/shared/theme';

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('class');
  document.documentElement.removeAttribute('style');
});

it('tracks live system colors and honors an explicit theme selection', async () => {
  const changes = new EventTarget();
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: false,
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: changes.addEventListener.bind(changes),
    removeEventListener: changes.removeEventListener.bind(changes),
    dispatchEvent: changes.dispatchEvent.bind(changes),
  });
  let theme: ReturnType<typeof useAppTheme> | undefined;
  const app = createApp({
    setup() {
      theme = useAppTheme();
      return () => null;
    },
  });
  app.mount(document.createElement('div'));
  try {
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.documentElement.style.getPropertyValue('--color-brand-logo')).toBe('#111');
    changes.dispatchEvent(Object.assign(new Event('change'), { matches: true }));
    await nextTick();
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--color-brand-logo')).toBe('#fff');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    theme?.setMode('light');
    await nextTick();
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.documentElement.style.getPropertyValue('--color-brand-logo')).toBe('#111');
    theme?.setMode('system');
    await nextTick();
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--color-brand-logo')).toBe('#fff');
  } finally {
    app.unmount();
  }
});
