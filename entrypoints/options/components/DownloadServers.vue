<script setup lang="ts">
import { NButton, NFormItem, NInput, NInputNumber } from 'naive-ui';
import type { Aria2Server } from '@/lib/schema';
import { useI18n } from '@/shared/i18n/engine';

const props = defineProps<{ proxy?: string; servers?: Aria2Server[] }>();
const emit = defineEmits<{
  'update:proxy': [value: string];
  'update:servers': [value: Aria2Server[]];
}>();
const { t } = useI18n();

function updateServer(index: number, patch: Partial<Aria2Server>) {
  emit(
    'update:servers',
    (props.servers ?? []).map((server, i) => (index === i ? { ...server, ...patch } : server)),
  );
}
function addServer() {
  emit('update:servers', [...(props.servers ?? []), { host: '', port: 6800, secret: '' }]);
}
function removeServer(index: number) {
  emit(
    'update:servers',
    (props.servers ?? []).filter((_, i) => i !== index),
  );
}
</script>

<template>
  <section class="servers">
    <NFormItem :label="t('route_primary_proxy')" :show-feedback="false">
      <NInput
        :value="proxy ?? ''"
        placeholder="http://127.0.0.1:7890"
        @update:value="emit('update:proxy', $event)"
      />
    </NFormItem>
    <p class="hint">{{ t('route_proxy_hint') }}</p>
    <fieldset v-for="(server, index) in servers" :key="index">
      <legend>{{ t('route_server') }} {{ index + 2 }}</legend>
      <div class="fields">
        <NFormItem :label="t('options_api_host_label')" :show-feedback="false">
          <NInput
            :value="server.host"
            @update:value="updateServer(index, { host: $event.trim() })"
          />
        </NFormItem>
        <NFormItem :label="t('options_api_port_label')" :show-feedback="false">
          <NInputNumber
            :value="server.port"
            :min="1"
            :max="65535"
            @update:value="updateServer(index, { port: $event ?? 6800 })"
          />
        </NFormItem>
        <NFormItem :label="t('options_api_secret_label')" :show-feedback="false">
          <NInput
            :value="server.secret"
            type="password"
            show-password-on="click"
            @update:value="updateServer(index, { secret: $event })"
          />
        </NFormItem>
        <NFormItem :label="t('route_http_proxy')" :show-feedback="false">
          <NInput
            :value="server.proxy ?? ''"
            placeholder="http://127.0.0.1:7890"
            @update:value="updateServer(index, { proxy: $event })"
          />
        </NFormItem>
      </div>
      <NButton size="small" @click="removeServer(index)">{{ t('route_remove_server') }}</NButton>
    </fieldset>
    <NButton size="small" secondary @click="addServer">{{ t('route_add_server') }}</NButton>
  </section>
</template>

<style scoped>
.servers {
  display: grid;
  gap: 12px;
  margin-top: 20px;
  justify-items: stretch;
}
.servers > button {
  justify-self: start;
}
.hint {
  margin: 0;
  color: var(--color-on-surface-variant);
  font-size: 12px;
}
fieldset {
  padding: 12px;
  border: 1px solid var(--color-outline-variant);
  border-radius: 10px;
}
.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
</style>
