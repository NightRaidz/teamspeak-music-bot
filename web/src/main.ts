import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router/index.js';
import './styles/global.scss';
import './styles/mobile.scss';
import { useAuthStore } from './stores/auth.js';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
useAuthStore(pinia).applyToken(useAuthStore(pinia).token);
app.use(router);
app.mount('#app');
