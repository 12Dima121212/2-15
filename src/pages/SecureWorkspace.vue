
<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '../services/secureApi.js';
import { useAuthStore } from '../store/auth.js';

const auth = useAuthStore();

const kind = ref('tasks');
const tasks = ref([]);
const projects = ref([]);

const editing = ref(null);
const title = ref('');
const description = ref('');
const status = ref('todo');
const priority = ref('medium');
const projectId = ref(null);
const dueDate = ref('');
const search = ref('');

const busy = ref(false);
const error = ref('');
const success = ref('');

const statusLabels = {
  todo: 'До виконання',
  in_progress: 'У роботі',
  done: 'Виконано',
};

const priorityLabels = {
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий',
};

const rows = computed(() => {
  const source = kind.value === 'tasks'
    ? tasks.value
    : projects.value;

  const query = search.value.trim().toLowerCase();

  return source.filter(row =>
    `${row.title || row.name} ${row.description || ''}`
      .toLowerCase()
      .includes(query),
  );
});

const doneCount = computed(() =>
  tasks.value.filter(t => t.status === 'done').length,
);

const progressCount = computed(() =>
  tasks.value.filter(t => t.status === 'in_progress').length,
);

function reset() {
  editing.value = null;
  title.value = '';
  description.value = '';
  status.value = 'todo';
  priority.value = 'medium';
  projectId.value = null;
  dueDate.value = '';
}

function switchKind(value) {
  kind.value = value;
  search.value = '';
  error.value = '';
  success.value = '';
  reset();
}

async function load() {
  const [p, t] = await Promise.all([
    api('/projects'),
    api('/tasks'),
  ]);

  projects.value = p;
  tasks.value = t;
}

async function run(action) {
  if (busy.value) return;

  busy.value = true;
  error.value = '';
  success.value = '';

  try {
    await action();
  } catch (e) {
    error.value = e.message === 'Project is not empty'
      ? 'Спочатку видаліть або перенесіть завдання проєкту.'
      : e.message;
  } finally {
    busy.value = false;
  }
}

function edit(row) {
  editing.value = row.id;
  title.value = row.title ?? row.name;
  description.value = row.description ?? '';
  status.value = row.status ?? 'todo';
  priority.value = row.priority ?? 'medium';
  projectId.value = row.projectId ?? null;
  dueDate.value = row.dueDate ?? '';
}

function projectName(id) {
  return projects.value.find(p => p.id === id)?.name
    || 'Без проєкту';
}

function save() {
  return run(async () => {
    const data = kind.value === 'projects'
      ? {
          name: title.value,
          description: description.value,
        }
      : {
          title: title.value,
          description: description.value,
          status: status.value,
          priority: priority.value,
          projectId: projectId.value,
          dueDate: dueDate.value || null,
        };

    const base = `/${kind.value}`;
    const updating = editing.value !== null;

    await api(
      updating ? `${base}/${editing.value}` : base,
      updating ? 'PUT' : 'POST',
      data,
    );

    reset();
    await load();

    success.value = updating
      ? 'Запис успішно оновлено.'
      : 'Запис успішно створено.';
  });
}

function remove(row) {
  if (!window.confirm(
    `Видалити "${row.title || row.name}"?`,
  )) return;

  return run(async () => {
    await api(`/${kind.value}/${row.id}`, 'DELETE');

    reset();
    await load();

    success.value = 'Запис успішно видалено.';
  });
}

function logout() {
  return run(async () => {
    await auth.logout();

    tasks.value = [];
    projects.value = [];
    search.value = '';
    reset();
  });
}

onMounted(() => run(load));
</script>

<template>
  <div class="workspace">
    <section class="hero">
      <div class="eyebrow">
        TASKFLOW / PRIVATE DASHBOARD
      </div>

      <h1>Особистий робочий простір</h1>
      <p>Користувач: {{ auth.user?.email }}</p>
      <p class="secure">● Захищена серверна сесія</p>

      <div class="actions">
        <button :disabled="busy" @click="run(load)">
          Оновити дані
        </button>

        <button
          class="danger"
          :disabled="busy"
          @click="logout"
        >
          Вийти
        </button>
      </div>
    </section>

    <div class="stats">
      <div>
        <span>Усього завдань</span>
        <strong>{{ tasks.length }}</strong>
      </div>
      <div>
        <span>У роботі</span>
        <strong>{{ progressCount }}</strong>
      </div>
      <div>
        <span>Виконано</span>
        <strong>{{ doneCount }}</strong>
      </div>
      <div>
        <span>Проєктів</span>
        <strong>{{ projects.length }}</strong>
      </div>
    </div>

    <div class="actions tabs">
      <button
        :class="{ primary: kind === 'tasks' }"
        :disabled="busy"
        @click="switchKind('tasks')"
      >
        Мої завдання
      </button>

      <button
        :class="{ primary: kind === 'projects' }"
        :disabled="busy"
        @click="switchKind('projects')"
      >
        Мої проєкти
      </button>
    </div>

    <p v-if="error" class="error" role="alert">
      {{ error }}
    </p>

    <p v-if="success" class="success" role="status">
      {{ success }}
    </p>

    <p v-if="busy">Завантаження...</p>

    <form @submit.prevent="save">
      <h2>
        {{ editing
          ? 'Редагування запису'
          : kind === 'tasks'
            ? 'Нове завдання'
            : 'Новий проєкт' }}
      </h2>

      <label>
        Назва
        <input
          v-model="title"
          required
          :maxlength="kind === 'tasks' ? 160 : 120"
          placeholder="Введіть назву"
        />
      </label>

      <label>
        Опис
        <textarea
          v-model="description"
          maxlength="2000"
          placeholder="Введіть опис"
        />
      </label>

      <template v-if="kind === 'tasks'">
        <label>
          Статус
          <select v-model="status">
            <option value="todo">До виконання</option>
            <option value="in_progress">У роботі</option>
            <option value="done">Виконано</option>
          </select>
        </label>

        <label>
          Пріоритет
          <select v-model="priority">
            <option value="low">Низький</option>
            <option value="medium">Середній</option>
            <option value="high">Високий</option>
          </select>
        </label>

        <label>
          Проєкт
          <select v-model="projectId">
            <option :value="null">Без проєкту</option>

            <option
              v-for="p in projects"
              :key="p.id"
              :value="p.id"
            >
              {{ p.name }}
            </option>
          </select>
        </label>

        <label>
          Термін виконання
          <input v-model="dueDate" type="date" />
        </label>
      </template>

      <button class="primary" :disabled="busy">
        {{ editing ? 'Зберегти зміни' : 'Додати' }}
      </button>

      <button
        v-if="editing"
        type="button"
        :disabled="busy"
        @click="reset"
      >
        Скасувати
      </button>
    </form>

    <div class="eyebrow">PERSONAL DATA</div>

    <h2>
      {{ kind === 'tasks' ? 'Мої завдання' : 'Мої проєкти' }}
    </h2>

    <input
      v-model="search"
      placeholder="Пошук записів..."
      aria-label="Пошук записів"
    />

    <p v-if="!rows.length && !busy" class="empty">
      {{ search
        ? 'Записів не знайдено.'
        : 'У вас поки немає записів.' }}
    </p>

    <article v-for="row in rows" :key="row.id">
      <h3>{{ row.title || row.name }}</h3>

      <p>{{ row.description || 'Без опису' }}</p>

      <template v-if="kind === 'tasks'">
        <div class="badges">
          <span :class="['badge', row.status]">
            {{ statusLabels[row.status] }}
          </span>

          <span :class="['badge', row.priority]">
            {{ priorityLabels[row.priority] }}
          </span>
        </div>

        <p>Проєкт: {{ projectName(row.projectId) }}</p>
        <p>Дедлайн: {{ row.dueDate || 'Не встановлено' }}</p>
      </template>

      <div class="actions">
        <button :disabled="busy" @click="edit(row)">
          Редагувати
        </button>

        <button
          class="danger"
          :disabled="busy"
          @click="remove(row)"
        >
          Видалити
        </button>
      </div>
    </article>

    <p class="note">
      Відображаються лише записи поточного користувача.
      Для роботи офлайн дошка зберігає картки й чергу змін у IndexedDB цього браузера.
    </p>
  </div>
</template>

<style scoped>
.workspace {
  background: #0d1726;
  color: #f0f6ff;
  min-height: 100%;
  padding: 20px;
  box-sizing: border-box;
  color-scheme: dark;
}

.hero {
  background: linear-gradient(135deg, #17334f, #142235);
  border: 1px solid #2b4057;
  border-radius: 18px;
  padding: 24px;
}

.eyebrow {
  color: #63c5ed;
  font-weight: 700;
  font-size: 12px;
  letter-spacing: 1.4px;
}

h1 {
  font-size: 26px;
}

h2 {
  font-size: 21px;
  margin: 8px 0;
}

h3 {
  margin: 0;
}

p {
  color: #a9bdd3;
  overflow-wrap: anywhere;
}

.secure {
  color: #65d6a4;
}

.stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 16px 0;
}

.stats > div {
  background: #142235;
  border: 1px solid #2b4057;
  border-radius: 12px;
  padding: 16px;
}

.stats span {
  color: #a9bdd3;
  font-size: 13px;
}

.stats strong {
  display: block;
  font-size: 28px;
  margin-top: 12px;
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.tabs {
  margin: 20px 0;
}

form, article {
  display: grid;
  gap: 14px;
  background: #142235;
  border: 1px solid #2b4057;
  border-radius: 14px;
  padding: 18px;
  margin: 16px 0;
}

label {
  display: grid;
  gap: 7px;
  color: #a9bdd3;
  font-size: 13px;
}

input, textarea, select, button {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  padding: 11px;
  background: #101b2b;
  color: #f0f6ff;
  border: 1px solid #344a64;
  border-radius: 8px;
  font: inherit;
}

textarea {
  min-height: 80px;
  resize: vertical;
}

button {
  cursor: pointer;
  background: #1d3248;
}

button.primary {
  background: #146a89;
  border-color: #319bc9;
  font-weight: 600;
}

button.danger {
  border-color: #80434a;
  color: #fca5a5;
}

button:disabled {
  opacity: 0.5;
}

.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.badge {
  background: #26384e;
  border-radius: 20px;
  padding: 6px 12px;
  font-size: 12px;
}

.done {
  background: #173c32;
  color: #86efac;
}

.in_progress {
  background: #493a22;
  color: #fde68a;
}

.high {
  background: #422630;
  color: #fca5a5;
}

.medium {
  color: #fde68a;
}

.low {
  color: #93c5fd;
}

.error, .success, .empty {
  border-radius: 9px;
  padding: 14px;
}

.error {
  background: #422630;
  color: #fca5a5;
}

.success {
  background: #173c32;
  color: #86efac;
}

.empty {
  text-align: center;
  background: #142235;
}

article p {
  margin: 0;
}

.note {
  text-align: center;
  font-size: 12px;
}

@media (min-width: 768px) {
  .workspace {
    padding: 24px max(24px, calc((100% - 1200px) / 2));
  }

  .stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
