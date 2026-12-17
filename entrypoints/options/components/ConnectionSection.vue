<script lang="ts" setup>
/** Connection settings section. */
import { computed } from 'vue';
import { NSelect, NFormItem, NInput, NInputNumber, NButton, NTag, NIcon } from 'naive-ui';
import { CheckmarkCircleOutline, CloseCircleOutline } from '@vicons/ionicons5';
import type { ConnectionStatus, DesktopIdentity } from '@/lib/api';
import { legacyDesktopName } from '@/lib/legacy';
import LegacyDesktopNotice from '@/shared/components/LegacyDesktopNotice.vue';
import UnsupportedDesktop from '@/shared/components/UnsupportedDesktop.vue';
import {
  RPC_PROTOCOLS,
  type RpcProtocol,
  DEFAULT_API_HOST,
  DEFAULT_CONNECTION_CONFIG,
  isLocalApiHost,
  isValidApiHost,
} from '@/lib/schema';

const props = defineProps<{
  protocol?: RpcProtocol;
  alias?: string;
  serverNumber?: number;
  proxy?: string;
  host: string;
  port: number | null;
  secret: string;
  status: ConnectionStatus;
  version: string | null;
  /** The desktop that answered last; an older one keeps its update notice here. */
  desktop: DesktopIdentity | null;
  error: string | null;
  testing: boolean;
}>();

const emit = defineEmits<{
  'update:protocol': [value: RpcProtocol];
  'update:alias': [value: string];
  'update:host': [value: string];
  'update:port': [value: number | null];
  'update:secret': [value: string];
  'update:proxy': [value: string];
  test: [];
}>();

import { useI18n } from '@/shared/i18n/engine';

const { t: i18n } = useI18n();

const protocolOptions = RPC_PROTOCOLS.map((value) => ({ value, label: value + '://' }));
const isConnected = computed(() => props.status === 'connected');
/** Downloads carry cookies and sign-in headers to whatever machine this names. */
const hostValid = computed(() => isValidApiHost(props.host));
const remote = computed(() => hostValid.value && !isLocalApiHost(props.host));
const legacyDesktop = computed(() => props.desktop && legacyDesktopName(props.desktop));

/** Map API error names to translated messages. */
const ERROR_I18N: Record<string, [key: string, fallback: string]> = {
  ApiUnreachableError: ['error_api_unreachable', 'Cannot connect to aria2'],
  ApiAuthError: ['error_api_auth', 'API secret is incorrect'],
  ApiTimeoutError: ['error_api_timeout', 'Connection timed out'],
  ApiEngineStartingError: ['error_engine_starting', 'aria2 engine is starting'],
  ApiEngineUnavailableError: ['error_engine_unavailable', 'aria2 engine is unavailable'],
  UnknownError: ['error_unknown', 'An unknown error occurred'],
};

const errorMessage = computed(() => {
  if (!props.error) return null;
  const entry = ERROR_I18N[props.error] ?? ERROR_I18N.UnknownError!;
  return i18n(entry[0], entry[1]);
});
</script>

<template>
  <div class="section">
    <LegacyDesktopNotice v-if="legacyDesktop" :name="legacyDesktop" class="section__notice" />
    <div class="section__grid">
      <NFormItem :label="i18n('host_alias')" :show-feedback="false">
        <NInput
          :value="alias"
          style="width: 160px; max-width: 100%"
          :placeholder="host + ':' + (port ?? '')"
          @update:value="emit('update:alias', $event)"
        />
      </NFormItem>
      <NFormItem label="RPC" :show-feedback="false">
        <NSelect
          :value="protocol ?? 'http'"
          :options="protocolOptions"
          style="width: 105px"
          @update:value="emit('update:protocol', $event)"
        />
      </NFormItem>
      <NFormItem :show-feedback="false" :label="i18n('options_api_host_label', 'Host')">
        <NInput
          :value="host"
          :placeholder="DEFAULT_API_HOST"
          style="width: 200px; max-width: 100%"
          :status="host && !hostValid ? 'error' : undefined"
          @update:value="
            (v: string) => emit('update:host', v.trim() || (serverNumber ? '' : DEFAULT_API_HOST))
          "
        />
      </NFormItem>
      <NFormItem :show-feedback="false" :label="i18n('options_api_port_label', 'API Port')">
        <NInputNumber
          :value="port"
          :placeholder="String(DEFAULT_CONNECTION_CONFIG.port)"
          :min="serverNumber ? 1 : 1024"
          :max="65535"
          style="width: 140px; max-width: 100%"
          @update:value="emit('update:port', $event)"
        />
      </NFormItem>
      <NFormItem :show-feedback="false" :label="i18n('options_api_secret_label', 'API Secret')">
        <NInput
          :value="secret"
          type="password"
          show-password-on="click"
          :placeholder="i18n('options_api_secret_placeholder', 'Paste from desktop app')"
          style="width: 280px; max-width: 100%"
          @update:value="(v: string) => emit('update:secret', v)"
        />
      </NFormItem>
      <div class="section__test">
        <NButton type="primary" :disabled="!hostValid" :loading="testing" @click="emit('test')">
          <Transition :name="testing ? 'text-swap' : 'text-swap-reverse'" mode="out-in">
            <span v-if="testing" key="testing">
              {{ i18n('options_testing_connection', 'Testing...') }}
            </span>
            <span v-else key="idle">
              {{ i18n('options_test_connection', 'Test Connection') }}
            </span>
          </Transition>
        </NButton>
        <div role="status">
          <Transition name="fade" mode="out-in">
            <span
              v-if="isConnected && version"
              key="ok"
              class="section__feedback section__feedback--ok"
            >
              <NIcon :size="16"><CheckmarkCircleOutline /></NIcon>
              {{
                desktop?.product === 'motrix-next'
                  ? i18n('options_connection_success_motrix', 'Connected · Motrix Next')
                  : i18n('options_connection_success_prefix', 'Connected · aria2')
              }}
              <NTag size="small" round>v{{ version }}</NTag>
            </span>
            <span
              v-else-if="error && error !== 'ApiCompatibilityError'"
              key="err"
              class="section__feedback section__feedback--err"
            >
              <NIcon :size="16"><CloseCircleOutline /></NIcon>
              {{ errorMessage }}
            </span>
          </Transition>
        </div>
      </div>
    </div>
    <p v-if="host && !hostValid" class="section__hint section__hint--error">
      {{
        i18n(
          'options_api_host_invalid',
          'Enter a host name or IP address, without http:// or a port.',
        )
      }}
    </p>
    <p v-else-if="remote && (!protocol || protocol === 'http')" class="section__hint">
      {{
        i18n(
          'options_api_host_remote_hint',
          'Remote RPC uses HTTP. Connect only to an aria2 server you trust and set an RPC secret.',
        )
      }}
    </p>

    <Transition name="fade" mode="out-in">
      <UnsupportedDesktop
        v-if="error === 'ApiCompatibilityError'"
        :version="version"
        :checking="testing"
        class="section__compatibility"
        @retry="emit('test')"
      />
    </Transition>
    <div class="section__proxy">
      <NFormItem
        :label="serverNumber ? i18n('route_http_proxy') : i18n('route_primary_proxy')"
        :show-feedback="false"
      >
        <NInput
          :value="proxy ?? ''"
          placeholder="http://127.0.0.1:7890"
          @update:value="emit('update:proxy', $event)"
        />
      </NFormItem>
      <p class="section__hint">{{ i18n('route_proxy_hint') }}</p>
    </div>
    <div v-if="$slots.default" class="section__actions"><slot /></div>
  </div>
</template>

<style scoped>
.section__proxy {
  margin-top: 20px;
}
.section__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.section__compatibility {
  margin-top: 16px;
}
.section__notice {
  margin-bottom: 20px;
}
.section__grid {
  display: flex;
  align-items: flex-end;
  gap: 20px;
  flex-wrap: wrap;
}

.section__grid > * {
  min-width: 0;
  max-width: 100%;
}

.section__test {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.section__test > :empty {
  display: contents;
}

.section__feedback {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
}

.section__feedback--ok {
  color: var(--color-success);
}

.section__feedback--err {
  color: var(--color-error);
}

.section__hint {
  max-width: 560px;
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--color-on-surface-variant);
}

.section__hint--error {
  color: var(--color-error);
}
</style>
