<script lang="ts" setup>
/** Download behavior settings section. */
import { NFormItem, NSwitch } from 'naive-ui';
import CollapsePanel from '@/shared/components/CollapsePanel.vue';
import type { InterceptionScope } from '@/lib/schema';

defineProps<{
  enabled: boolean;
  interceptionScope: InterceptionScope;
  hideDownloadBar: boolean;
  canControlDownloadUi: boolean;
  showPopupAfterHandoff: boolean;
  forwardRequestHeaders: boolean;
  altClickBypass: boolean;
}>();

const emit = defineEmits<{
  'update:enabled': [value: boolean];
  'update:scope': [value: Partial<InterceptionScope>];
  'update:hideDownloadBar': [value: boolean];
  'update:showPopupAfterHandoff': [value: boolean];
  'update:forwardRequestHeaders': [value: boolean];
  'update:altClickBypass': [value: boolean];
}>();

import { useI18n } from '@/shared/i18n/engine';

const { t: i18n } = useI18n();
</script>

<template>
  <div class="settings-section">
    <section class="settings-group">
      <NFormItem
        class="settings-row"
        :show-feedback="false"
        :label="i18n('options_enabled_label', 'Enable Download Interception')"
      >
        <NSwitch :value="enabled" @update:value="emit('update:enabled', $event)" />
      </NFormItem>

      <CollapsePanel :open="enabled">
        <div class="settings-subpanel">
          <NFormItem
            class="settings-row settings-row--nested"
            :show-feedback="false"
            :label="i18n('options_scope_browser_downloads_label', 'Regular Downloads')"
          >
            <NSwitch
              :value="interceptionScope.browserDownloads"
              @update:value="emit('update:scope', { browserDownloads: $event })"
            />
          </NFormItem>

          <NFormItem
            class="settings-row settings-row--nested"
            :show-feedback="false"
            :label="i18n('options_scope_magnet_label', 'Magnet Links')"
          >
            <NSwitch
              :value="interceptionScope.magnet"
              @update:value="emit('update:scope', { magnet: $event })"
            />
          </NFormItem>

          <NFormItem
            class="settings-row settings-row--nested"
            :show-feedback="false"
            :label="i18n('options_scope_other_extensions_label', 'Downloads From Other Extensions')"
          >
            <NSwitch
              :value="interceptionScope.otherExtensions"
              @update:value="emit('update:scope', { otherExtensions: $event })"
            />
          </NFormItem>
          <p class="settings-hint">
            {{ i18n('options_scope_other_extensions_hint') }}
          </p>
        </div>
      </CollapsePanel>
    </section>

    <section class="settings-group">
      <h3 class="settings-group-title">
        {{ i18n('options_privacy_section_label', 'Privacy') }}
      </h3>

      <NFormItem
        class="settings-row"
        :show-feedback="false"
        :label="i18n('options_forward_request_headers_label', 'Forward Request Headers')"
      >
        <NSwitch
          :value="forwardRequestHeaders"
          @update:value="emit('update:forwardRequestHeaders', $event)"
        />
      </NFormItem>
    </section>

    <section class="settings-group">
      <h3 class="settings-group-title">
        {{ i18n('options_download_handling_section_label', 'Download Handling') }}
      </h3>

      <NFormItem
        class="settings-row"
        :show-feedback="false"
        :label="i18n('options_alt_click_bypass_label', 'Alt-Click Downloads With the Browser')"
      >
        <NSwitch :value="altClickBypass" @update:value="emit('update:altClickBypass', $event)" />
      </NFormItem>

      <NFormItem
        v-if="canControlDownloadUi"
        class="settings-row"
        :show-feedback="false"
        :label="i18n('options_hide_download_bar_label', 'Hide Browser Download Bar')"
      >
        <NSwitch :value="hideDownloadBar" @update:value="emit('update:hideDownloadBar', $event)" />
      </NFormItem>

      <!-- Only Chromium opens an extension popup without a click. -->
      <NFormItem
        v-if="canControlDownloadUi"
        class="settings-row"
        :show-feedback="false"
        :label="i18n('options_show_popup_after_handoff_label', 'Show Downloads After Sending')"
      >
        <NSwitch
          :value="showPopupAfterHandoff"
          @update:value="emit('update:showPopupAfterHandoff', $event)"
        />
      </NFormItem>
    </section>
  </div>
</template>
