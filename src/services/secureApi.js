
const SESSION_KEY = 'taskflow.session';

export const session = {
  get: () => sessionStorage.getItem(SESSION_KEY),

  set: token =>
    sessionStorage.setItem(SESSION_KEY, token),

  clear: () =>
    sessionStorage.removeItem(SESSION_KEY),
};

export async function api(path, method = 'GET', data, token = session.get()) {

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 10000);

  try {
    const response = await fetch(`/api${path}`, {
      method,
      cache: 'no-store',
      signal: controller.signal,

      headers: {
        Accept: 'application/json',

        ...(data !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),

        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {}),
      },

      ...(data !== undefined
        ? { body: JSON.stringify(data) }
        : {}),
    });

    const result = await response.json();

    if (!response.ok) {
      const error = new Error(
        result.error || 'Request failed',
      );

      error.status = response.status;

      const publicAuthRoute = [
        '/auth/login',
        '/auth/register',
      ].includes(path);

      if (
        response.status === 401 &&
        !publicAuthRoute &&
        token &&
        session.get() === token
      ) {
        session.clear();

        window.dispatchEvent(
          new CustomEvent('taskflow:unauthorized', {
            detail: 'Сесія завершилася. Увійдіть повторно.',
          }),
        );
      }

      if (response.status === 429) {
        error.message =
          'Забагато спроб входу. Спробуйте пізніше.';

        error.retryAfter =
          response.headers.get('Retry-After');
      }

      throw error;
    }

    return result;

  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(
        'Перевищено час очікування відповіді сервера.',
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        'Сервер недоступний. Перевірте підключення.',
      );
    }

    throw error;

  } finally {
    clearTimeout(timeout);
  }
}
