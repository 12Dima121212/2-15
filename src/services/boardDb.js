import { openDB } from 'idb';

let connection;
function database() {
  return connection ??= openDB('taskflow-board-v12', 1, {
    upgrade(db) {
      db.createObjectStore('snapshots', { keyPath: 'owner' });
      db.createObjectStore('outbox', { keyPath: ['owner', 'taskId'] })
        .createIndex('owner', 'owner');
    }
  });
}

export async function readBoard(owner) {
  const db = await database();
  const tx = db.transaction(['snapshots','outbox']);
  const [snapshot, pending] = await Promise.all([
    tx.objectStore('snapshots').get(owner),
    tx.objectStore('outbox').index('owner').getAll(owner),
    tx.done
  ]);
  return { cards: snapshot?.cards ?? [], pending };
}

export async function enqueue(owner, card, status) {
  const db = await database();
  await db.add('outbox', {
    owner, taskId: card.id, title: card.title, version: card.status_version,
    status, key: crypto.randomUUID(), issue: ''
  });
}

export async function settle(owner, decisions, cards) {
  const db = await database();
  const tx = db.transaction(['snapshots','outbox'], 'readwrite');
  const outbox = tx.objectStore('outbox');
  await tx.objectStore('snapshots').put({ owner, cards });
  for (const { edit, issue } of decisions) {
    const id = [owner, edit.taskId];
    const current = await outbox.get(id);
    if (current?.key !== edit.key) continue;
    if (issue) await outbox.put({ ...current, issue });
    else await outbox.delete(id);
  }
  await tx.done;
}

export async function acceptServer(edit) {
  const db = await database();
  const tx = db.transaction('outbox', 'readwrite');
  const id = [edit.owner, edit.taskId];
  const row = await tx.store.get(id);
  if (row?.issue && row.key === edit.key) await tx.store.delete(id);
  await tx.done;
}
