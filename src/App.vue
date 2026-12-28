
<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue';

import { useAuthStore } from './store/auth.js';
import AuthPage from './pages/AuthPage.vue';
import SecureWorkspace from './pages/SecureWorkspace.vue';

import KanbanPage from './pages/KanbanPage.vue';
const board = ref(true);
const auth = useAuthStore();
const error = ref('');
watch(() => auth.user?.id, () => { board.value = true; });

function unauthorized(event) {
  board.value = true;
  auth.reset(
    event.detail ||
    'Сесія завершилася. Увійдіть повторно.',
  );
}

async function restore() {
  error.value = '';

  try {
    await auth.restore();
  } catch (e) {
    error.value = e.message;
  }
}

onMounted(() => {
  window.addEventListener(
    'taskflow:unauthorized',
    unauthorized,
  );

  restore();
});

onUnmounted(() => {
  window.removeEventListener(
    'taskflow:unauthorized',
    unauthorized,
  );
});
</script>

<template>
  <f7-app name="TaskFlow" theme="auto">
    <f7-view main>
      <f7-page>
        <f7-navbar title="TaskFlow" />

        <f7-block v-if="!auth.ready">
          Перевірка сесії...
        </f7-block>

        <f7-block v-else-if="error">
          <p>{{ error }}</p>
          <f7-button fill @click="restore">
            Повторити підключення
          </f7-button>
        </f7-block>

        <template v-else-if="auth.authenticated">
          <nav class="board-nav">
            <button :aria-pressed="board" @click="board = true">Дошка</button>
            <button :aria-pressed="!board" @click="board = false">Завдання і проєкти</button>
          </nav>
          <KanbanPage v-if="board" :owner="auth.user.id" :key="auth.user.id" />
          <SecureWorkspace v-else :key="auth.user.id" />
        </template>

        <AuthPage v-else />
      </f7-page>
    </f7-view>
  </f7-app>
</template>
