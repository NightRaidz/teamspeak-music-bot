import { defineStore } from 'pinia';
import axios from 'axios';

const TOKEN_KEY = 'tsmusicbot.adminToken';

interface AuthStatus {
  authenticated: boolean;
  setupRequired: boolean;
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem(TOKEN_KEY) || '',
    authenticated: false,
    setupRequired: true,
    initialized: false,
  }),

  actions: {
    applyToken(token: string) {
      this.token = token;
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
        axios.defaults.headers.common.Authorization = `Bearer ${token}`;
      } else {
        localStorage.removeItem(TOKEN_KEY);
        delete axios.defaults.headers.common.Authorization;
      }
    },

    async refreshStatus() {
      if (this.token) this.applyToken(this.token);
      try {
        const res = await axios.get<AuthStatus>('/api/auth/session/status');
        this.authenticated = res.data.authenticated;
        this.setupRequired = res.data.setupRequired;
      } catch {
        this.authenticated = false;
        this.setupRequired = true;
      } finally {
        this.initialized = true;
      }
    },

    async login(password: string) {
      const res = await axios.post<{ token: string }>('/api/auth/session/login', { password });
      this.applyToken(res.data.token);
      await this.refreshStatus();
    },

    async setPassword(password: string) {
      const res = await axios.post<{ token: string }>('/api/auth/session/password', { password });
      this.applyToken(res.data.token);
      await this.refreshStatus();
    },

    async logout() {
      try {
        await axios.post('/api/auth/session/logout');
      } finally {
        this.applyToken('');
        this.authenticated = false;
      }
    },
  },
});
