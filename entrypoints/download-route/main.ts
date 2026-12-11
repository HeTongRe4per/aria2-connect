import { createApp } from 'vue';
import { storage } from '#imports';
import { bootstrapStoredTheme } from '@/shared/theme';
import '@/assets/styles/globals.css';
import App from './App.vue';

await bootstrapStoredTheme(storage);
createApp(App).mount('#app');
