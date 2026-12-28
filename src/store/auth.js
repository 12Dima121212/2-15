
import { defineStore } from 'pinia';

import {
  api,
  session,
} from '../services/secureApi.js';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    ready: false,
    notice: '',
  }),

  getters: {
    authenticated: state => Boolean(state.user),
  },

  actions: {
    reset(message = '') {
      session.clear();

      this.user = null;
      this.notice = message;
    },

    async restore() {
      this.ready = false;

      try {
        if (session.get()) {
          this.user = await api('/auth/me');
        } else {
          this.user = null;
        }

      } catch (error) {
        if (error.status === 401) {
          this.reset(
            'Сесія завершилася. Увійдіть повторно.',
          );
        } else {
          throw error;
        }

      } finally {
        this.ready = true;
      }
    },

    async authenticate(mode, email, password) {
      const { token, user } = await api(
        `/auth/${mode}`,
        'POST',
        {
          email,
          password,
        },
      );

      session.set(token);

      this.user = user;
      this.notice = '';
      this.ready = true;
    },

    async logout() {
      try {
        await api('/auth/logout', 'POST');

      } catch (error) {
        if (error.status !== 401) {
          throw error;
        }
      }

      this.reset();
    },
  },
});
