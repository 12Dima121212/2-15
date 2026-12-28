<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useAuthStore } from '../store/auth.js';
import { session } from '../services/secureApi.js';
import { enqueue, readBoard, acceptServer } from '../services/boardDb.js';
import { syncBoard } from '../services/syncBoard.js';

const {owner} = defineProps({owner:{type:String,required:true}});
const auth = useAuthStore();
const token = session.get();
const names = {todo:'Нові',in_progress:'У роботі',done:'Виконано'};
const cards = ref([]), pending = ref([]), online = ref(navigator.onLine);
const busy = ref(true), notice = ref(''), ready = ref(false);
const channel = new BroadcastChannel('taskflow-board-v12');
const issues = computed(() => pending.value.filter(p => p.issue));
const visible = computed(() => cards.value.map(card => {
  const edit = pending.value.find(p => p.taskId === card.id);
  return {...card, edit, status: edit && !edit.issue ? edit.status : card.status};
}));
let closed = false;
async function load() {
  const data = await readBoard(owner);
  cards.value = data.cards;
  pending.value = data.pending;
  ready.value = true;
}
async function refresh() {
  if (closed || session.get() !== token) return;
  try { await load(); } catch { notice.value = 'Не вдалося прочитати IndexedDB.'; }
}
channel.onmessage = event => { if(event.data === owner) refresh(); };
async function run(action) {
  if (busy.value || closed) return;
  busy.value = true;
  notice.value = '';
  try {
    if (action) {
      await action();
      await load();
      channel.postMessage(owner);
    }
    if (navigator.onLine) {
      await syncBoard(owner,token);
      if (!closed) channel.postMessage(owner);
    }
  } catch (e) {
    notice.value = e.name === 'ConstraintError' ? 'Ця картка вже має зміну в черзі.' :
      'Не вдалося завершити операцію. ' + e.message;
  } finally {
    await refresh();
    busy.value = false;
  }
}
function move(card,event) {
  const status = event.target.value;
  event.target.value = card.status;
  if (!card.edit && card.status !== status) run(() => enqueue(owner,card,status));
}
function connection() {
  online.value = navigator.onLine;
  if (online.value) run();
}
async function logout() {
  try { await auth.logout(); } catch(e) { notice.value = e.message; }
}
onMounted(async () => {
  window.addEventListener('online',connection);
  window.addEventListener('offline',connection);
  await refresh();
  busy.value = false;
  await run();
});
onUnmounted(() => {
  closed = true;
  channel.close();
  window.removeEventListener('online',connection);
  window.removeEventListener('offline',connection);
});
</script>

<template>
  <main class="kb">
    <header>
      <div><small> TASKFLOW / KANBAN </small><h1>Моя дошка</h1></div>
      <div class="tools">
        <b :class="{off:!online}">● {{ online ? 'Онлайн' : 'Офлайн' }}</b>
        <span>У черзі: {{ pending.length }}</span>
        <button class="sync" :disabled="busy || !online" @click="run()">
          {{ busy ? 'Оновлення…' : 'Синхронізувати' }}
        </button>
        <button :disabled="busy || !online" @click="logout">Вийти</button>
      </div>
    </header>
    <p v-if="notice" role="alert">{{ notice }}</p>
    <aside v-for="p in issues" :key="p.key">
      <div><strong>{{ p.title }}</strong> · {{ p.issue }}<br>Ваш вибір: {{ names[p.status] }} · початкова версія {{ p.version }}</div>
      <button :disabled="busy" @click="run(() => acceptServer(p))">Прийняти стан сервера</button>
    </aside>
    <div v-if="ready" class="lanes">
      <section v-for="(name,s) in names" :key="s" :class="s">
        <h2>{{ name }} <span>{{ visible.filter(t=>t.status===s).length }}</span></h2>
        <article v-for="card in visible.filter(t=>t.status===s)" :key="card.id">
          <strong>{{ card.title }}</strong>
          <p>Версія {{ card.status_version }} <em v-if="card.edit">{{ card.edit.issue ? 'Конфлікт' : 'Очікує' }}</em></p>
          <label>Статус
            <select :value="card.status" :disabled="busy || !!card.edit" @change="move(card,$event)">
              <option v-for="(label,key) in names" :key="key" :value="key">{{ label }}</option>
            </select>
          </label>
        </article>
        <div v-if="!visible.some(t=>t.status===s)" class="empty">Немає завдань</div>
      </section>
    </div>
  </main>
</template>

<style>
.board-nav,.kb {background:#0d1726;color:#f0f6ff;padding:18px 4%;color-scheme:dark}
.board-nav,.kb header,.kb aside,.kb .tools,.kb h2,.kb label {display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.board-nav {padding-bottom:0}
.board-nav button,.kb button,.kb select {width:auto;min-width:0;max-width:100%;font:inherit;background:#1c3148;border:1px solid #385576;color:#edf7ff;border-radius:10px;padding:10px 14px;cursor:pointer}
.board-nav [aria-pressed=true],.kb .sync {background:#116a93;border-color:#239dcb}
.kb :disabled {opacity:.68;cursor:default}
.kb {min-height:90vh;box-sizing:border-box}
.kb header,.kb aside,.kb h2,.kb label {justify-content:space-between}
.kb header {background:linear-gradient(120deg,#173650,#132339);padding:24px;border-radius:16px}
.kb small {letter-spacing:2px;color:#7ddafa}
.kb h1 {margin:5px 0 0;font-size:26px}
.kb b {color:#73e4bf}
.kb .off,.kb em,.kb aside,.kb [role=alert] {color:#ffcf83}
.kb aside {padding:16px;background:#45351e;margin-top:14px;border-radius:14px}
.kb .lanes {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:20px}
.kb section {border-radius:14px;padding:16px;background:#132135;border-top:3px solid #9db5ef}
.kb .in_progress {border-color:#ffbf62}
.kb .done {border-color:#60d7ad}
.kb h2 {font-size:17px;margin:0 0 15px}
.kb article,.kb .empty {background:#1c3049;padding:18px;border-radius:12px;margin:10px 0;overflow-wrap:anywhere}
.kb article strong {font-size:16px}
.kb p,.kb .empty,.kb label {color:#bad0e4}
.kb em {font-style:normal;margin-left:10px;font-weight:bold}
.kb .empty {text-align:center;background:transparent;border:1px dashed #364b65}
@media(max-width:760px){.kb .lanes{grid-template-columns:1fr}.kb header{padding:16px}.kb .tools{gap:9px}}
</style>
