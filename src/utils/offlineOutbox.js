const OUTBOX_KEY = 'love_space_outbox_v1';

export function readOutbox() {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function enqueueOutbox(item) {
  try {
    const list = readOutbox();
    list.push({ ...item, queuedAt: Date.now() });
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(list.slice(-50)));
  } catch {
    // ignore quota errors
  }
}

export function removeOutboxItem(tempId) {
  try {
    const next = readOutbox().filter((i) => i.tempId !== tempId);
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function clearOutbox() {
  try {
    localStorage.removeItem(OUTBOX_KEY);
  } catch {
    // ignore
  }
}
