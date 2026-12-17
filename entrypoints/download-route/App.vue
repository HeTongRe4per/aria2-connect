<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed } from 'vue';
import { browser } from 'wxt/browser';
import { createI18n } from '@/shared/i18n/engine';
import { useAppTheme } from '@/shared/theme';
import { loadSnapshot } from '@/lib/storage';
import { parseUiPrefs } from '@/lib/schema';
import { z } from '@/lib/validation';

const theme = useAppTheme();
const id = window.location.hash.slice(1);
const { t, setLocale } = createI18n('auto');
const detailsSchema = z.object({
  ok: z.literal(true),
  name: z.string(),
  automatic: z.boolean(),
  servers: z.array(z.object({ label: z.string(), proxyAvailable: z.boolean() })).min(1),
});
const details = ref<z.output<typeof detailsSchema>>();
const server = ref(0);
const useProxy = ref(false);
const directory = ref('');
const proxyAvailable = computed(() =>
  Boolean(details.value?.servers[server.value]?.proxyAvailable),
);
const busy = ref(false);
const error = ref('');
const updateTheme: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
  changes,
  area,
) => {
  if (area !== 'local' || !changes.uiPrefs) return;
  const prefs = parseUiPrefs(changes.uiPrefs.newValue);
  theme.setMode(prefs.theme);
  theme.setColorScheme(prefs.colorScheme);
  setLocale(prefs.locale);
};
onMounted(async () => {
  browser.storage.onChanged.addListener(updateTheme);
  void loadSnapshot().then(({ uiPrefs }) => {
    setLocale(uiPrefs.locale);
  });
  try {
    const result: unknown = await browser.runtime.sendMessage({ type: 'DOWNLOAD_ROUTE_GET', id });
    details.value = detailsSchema.parse(result);
  } catch {
    error.value = 'route_expired';
  }
});
onUnmounted(() => browser.storage.onChanged.removeListener(updateTheme));

async function send() {
  if (busy.value || !details.value) return;
  busy.value = true;
  error.value = '';
  try {
    const response: unknown = await browser.runtime.sendMessage({
      type: 'DOWNLOAD_ROUTE_SEND',
      id,
      server: server.value,
      directory: directory.value,
      useProxy: proxyAvailable.value && useProxy.value,
    });
    const result = z.object({ ok: z.boolean(), error: z.string().optional() }).parse(response);
    if (result.ok) window.close();
    else error.value = result.error ?? 'route_failed';
  } catch {
    error.value = 'route_failed';
  } finally {
    busy.value = false;
  }
}
async function skip() {
  await browser.runtime.sendMessage({ type: 'DOWNLOAD_ROUTE_SKIP', id }).catch(() => undefined);
  window.close();
}
</script>

<template>
  <main>
    <h1>{{ t('route_title') }}</h1>
    <form v-if="details" @submit.prevent="send">
      <p class="filename">{{ details.name }}</p>
      <label for="server">{{ t('route_server') }}</label>
      <select id="server" v-model.number="server" :disabled="busy" @change="useProxy = false">
        <option v-for="(target, index) in details.servers" :key="index" :value="index">
          {{ target.label }}
        </option>
      </select>
      <label for="directory">{{ t('route_directory') }}</label>
      <input
        id="directory"
        v-model.trim="directory"
        type="text"
        :placeholder="t('route_directory_hint')"
        :disabled="busy"
      />
      <p v-if="!proxyAvailable">{{ t('route_proxy_unavailable') }}</p>
      <p v-if="error" role="alert" class="error">{{ t(error) }}</p>
      <div class="footer">
        <label class="check">
          <input v-model="useProxy" type="checkbox" :disabled="busy || !proxyAvailable" />
          {{ t('route_use_proxy') }}
        </label>
        <div class="actions">
          <button type="button" :disabled="busy" @click="skip">
            {{ t(details.automatic ? 'route_browser' : 'route_cancel') }}
          </button>
          <button class="primary" type="submit" :disabled="busy || Boolean(error)">
            {{ t(busy ? 'route_sending' : 'media_download') }}
          </button>
        </div>
      </div>
    </form>
    <p v-else role="status">{{ t(error || 'route_loading') }}</p>
    <button v-if="!details && error" @click="skip">{{ t('route_cancel') }}</button>
  </main>
</template>

<style>
body {
  margin: 0;
  background: var(--color-surface);
  accent-color: var(--color-primary);
  color: var(--color-on-surface);
  font: 14px var(--font-sans);
}
main {
  padding: 12px 16px;
}
h1 {
  font-size: 19px;
  margin: 0 0 6px;
}
form {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px 12px;
}
p {
  margin: 0;
}
form > :is(p, .footer) {
  grid-column: 1 / -1;
}
.filename {
  overflow-wrap: anywhere;
}
select,
input[type='text'],
button {
  font: inherit;
  padding: 5px 9px;
  min-width: 0;
  color: var(--color-on-surface);
  background: var(--color-surface-container);
  border: 1px solid var(--color-outline-variant);
  border-radius: 8px;
}
button {
  cursor: pointer;
}
button:disabled {
  cursor: default;
  opacity: 0.65;
}
.check,
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.actions {
  margin-inline-start: auto;
}
input::placeholder {
  color: var(--color-on-surface-variant);
}
:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}
.primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
  border: 1px solid transparent;
}
.error {
  color: var(--color-error);
}
</style>
