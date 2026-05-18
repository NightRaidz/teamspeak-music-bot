<template>
  <div class="login-page">
    <div class="login-card">
      <h2>管理员登录</h2>
      <p class="subtitle">请输入管理员密码以继续使用 TSMusicBot WebUI</p>
      <form @submit.prevent="submit">
        <div class="form-group">
          <label>管理员密码</label>
          <input v-model="password" type="password" class="input" autofocus />
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn-primary" :disabled="loading">{{ loading ? '登录中…' : '登录' }}</button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const password = ref('');
const loading = ref(false);
const error = ref('');

async function submit() {
  loading.value = true;
  error.value = '';
  try {
    await auth.login(password.value);
    await router.push((route.query.redirect as string) || '/');
  } catch {
    error.value = '密码错误，请重试';
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped lang="scss">
.login-page {
  min-height: 60vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
.login-card {
  width: min(420px, 100%);
  padding: 32px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
}
.subtitle { color: var(--text-secondary); margin-bottom: 24px; }
.form-group { margin-bottom: 18px; }
label { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 600; }
.input {
  width: 100%;
  padding: 10px 14px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  color: var(--text-primary);
}
.error { color: var(--color-danger, #ef4444); margin-bottom: 16px; }
.btn-primary {
  width: 100%;
  padding: 10px 32px;
  background: var(--color-primary);
  color: white;
  border-radius: var(--radius-md);
  font-weight: 600;
}
.btn-primary:disabled { opacity: 0.6; cursor: wait; }
</style>
