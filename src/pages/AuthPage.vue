
<script setup>
import { ref } from 'vue';
import { useAuthStore } from '../store/auth.js';

const auth = useAuthStore();

const mode = ref('login');
const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

function switchMode() {
  mode.value = mode.value === 'login'
    ? 'register'
    : 'login';

  error.value = '';
  password.value = '';
  auth.notice = '';
}

async function submit() {
  if (busy.value) return;

  error.value = '';
  auth.notice = '';
  busy.value = true;

  try {
    await auth.authenticate(
      mode.value,
      email.value,
      password.value,
    );
  } catch (e) {
    const messages = {
      'Invalid credentials':
        'Неправильний email або пароль.',
      'Email already registered':
        'Такий email уже зареєстровано.',
      'Invalid email or password':
        'Перевірте email та пароль.',
    };

    error.value = messages[e.message] || e.message;
  } finally {
    busy.value = false;
    password.value = '';
  }
}
</script>

<template>
  <div class="auth-screen">
    <div class="auth-card">
      <div class="logo">TF</div>

      <div class="eyebrow">
        TASKFLOW / SECURE WORKSPACE
      </div>

      <h1>
        {{ mode === 'login' ? 'Вхід до TaskFlow' : 'Реєстрація' }}
      </h1>

      <p class="subtitle">
        Керуйте своїми завданнями та проєктами
        в особистому робочому просторі.
      </p>

      <div v-if="auth.notice" class="notice" role="alert">
        {{ auth.notice }}
      </div>

      <form @submit.prevent="submit">
        <label>
          Електронна пошта
          <input
            v-model="email"
            type="email"
            autocomplete="email"
            placeholder="user@example.com"
            maxlength="254"
            required
            :disabled="busy"
          />
        </label>

        <label>
          Пароль
          <input
            v-model="password"
            type="password"
            :autocomplete="mode === 'login'
              ? 'current-password'
              : 'new-password'"
            placeholder="Введіть пароль"
            minlength="12"
            maxlength="128"
            required
            :disabled="busy"
          />
        </label>

        <small>Щонайменше 12 символів</small>

        <div v-if="error" class="error" role="alert">
          {{ error }}
        </div>

        <button type="submit" :disabled="busy">
          {{ busy
            ? 'Обробка запиту...'
            : mode === 'login'
              ? 'Увійти'
              : 'Створити акаунт' }}
        </button>

        <button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="switchMode"
        >
          {{ mode === 'login'
            ? 'Зареєструватися'
            : 'Вже маю акаунт' }}
        </button>
      </form>

      <div class="footer">
        Захищений доступ · Cloudflare D1
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-screen {
  min-height: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: #0d1726;
  color: #f0f6ff;
  color-scheme: dark;
}

.auth-card {
  width: 100%;
  max-width: 420px;
  box-sizing: border-box;
  padding: 32px;
  border-radius: 20px;
  border: 1px solid #2b4057;
  background: linear-gradient(145deg, #172b43, #142235);
}

.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  margin-bottom: 24px;
  background: #146a89;
  border-radius: 16px;
  font-size: 24px;
  font-weight: 700;
}

.eyebrow {
  font-size: 11px;
  color: #63c5ed;
  letter-spacing: 1.5px;
  font-weight: 700;
}

h1 {
  font-size: 27px;
  margin: 12px 0;
}

.subtitle {
  color: #a9bdd3;
  line-height: 1.6;
  margin-bottom: 24px;
}

form {
  display: grid;
  gap: 15px;
}

label {
  display: grid;
  gap: 8px;
  color: #c1d1e4;
  font-size: 14px;
}

input {
  box-sizing: border-box;
  width: 100%;
  height: 46px;
  padding: 12px;
  background: #101b2b;
  color: #f0f6ff;
  border: 1px solid #344a64;
  border-radius: 9px;
  font: inherit;
}

input:focus {
  outline: 2px solid #39afe0;
}

button {
  min-height: 46px;
  background: #146a89;
  color: white;
  border: 1px solid #319bc9;
  border-radius: 9px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

button.secondary {
  background: #1d3248;
  border-color: #344a64;
}

button:disabled {
  opacity: 0.5;
}

small, .footer {
  color: #a9bdd3;
  font-size: 12px;
}

.footer {
  margin-top: 24px;
  text-align: center;
}

.error, .notice {
  padding: 12px;
  border-radius: 8px;
  font-size: 13px;
}

.error {
  color: #fca5a5;
  background: #422630;
}

.notice {
  color: #fde68a;
  background: #493a22;
  margin-bottom: 15px;
}
</style>
