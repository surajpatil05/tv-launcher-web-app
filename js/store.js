// Library state. Keeps the original storage key and item shape so saved data survives.
import { load, save } from './storage.js';
import { cleanShortcuts } from './links.js';

const KEY = 'tvLauncherLibraryV1';

function clean(data) {
  return {
    items: data?.items || {},
    collections: data?.collections || [],
    deleted: data?.deleted || {},
    shortcuts: cleanShortcuts(data?.shortcuts),
  };
}

let library = clean(load(KEY, null));

export const itemKey = (item) => `${item.mediaType || 'movie'}:${item.id}`;

function commit() {
  save(KEY, library);
  document.dispatchEvent(new CustomEvent('library'));
}

const record = (item) => {
  const { rank, ...rest } = item;
  return rest;
};

export const statusOf = (item) => library.items[itemKey(item)]?.status || null;
export const entry = (item) => library.items[itemKey(item)];

// status: 'queued' | 'watching' | 'watched' | null (null removes the record)
export function setStatus(item, status) {
  const key = itemKey(item);
  if (!status) {
    delete library.items[key];
    library.deleted[key] = Date.now();
  } else {
    delete library.deleted[key];
    library.items[key] = {
      addedAt: Date.now(),
      ...record(item),
      ...library.items[key],
      status,
      upNext: false,
      updatedAt: Date.now(),
      ...(status === 'watched' ? { watchedAt: Date.now() } : {}),
    };
  }
  commit();
}

export function toggleUpNext(item) {
  const saved = entry(item);
  if (!saved) return;
  saved.upNext = !saved.upNext;
  saved.updatedAt = Date.now();
  commit();
}

export const all = () => Object.values(library.items);

export function byStatus(status) {
  return all()
    .filter((i) => i.status === status)
    .sort((a, b) => Number(!!b.upNext) - Number(!!a.upNext)
      || (status === 'watched' ? (b.watchedAt || 0) - (a.watchedAt || 0) : (b.addedAt || 0) - (a.addedAt || 0)));
}

export const collections = () => library.collections;
export const collection = (id) => library.collections.find((c) => c.id === id);
export const inCollection = (id, item) => !!collection(id)?.items.some((x) => itemKey(x) === itemKey(item));

export function createCollection(name, items = []) {
  const created = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, items: items.map(record), updatedAt: Date.now() };
  library.collections.unshift(created);
  commit();
  return created;
}

export function renameCollection(id, name) {
  Object.assign(collection(id), { name, updatedAt: Date.now() });
  commit();
}

export function deleteCollection(id) {
  library.collections = library.collections.filter((c) => c.id !== id);
  library.deleted[`list:${id}`] = Date.now();
  commit();
}

export function toggleInCollection(id, item) {
  const target = collection(id);
  if (!target) return;
  target.items = inCollection(id, item)
    ? target.items.filter((x) => itemKey(x) !== itemKey(item))
    : [...target.items, record(item)];
  target.updatedAt = Date.now();
  commit();
}

export const shortcuts = () => library.shortcuts;

export function setShortcut(index, { name, url }) {
  library.shortcuts = cleanShortcuts(library.shortcuts.map((s, i) => (i === index ? { name, url, updatedAt: Date.now() } : s)));
  commit();
}

export const exportData = () => JSON.stringify(library, null, 2);

function assertValid(data) {
  const validItem = (i) => i && i.id != null && typeof i.title === 'string';
  const valid = data && typeof data.items === 'object' && Array.isArray(data.collections)
    && Object.values(data.items).every(validItem)
    && data.collections.every((c) => c.id && typeof c.name === 'string' && Array.isArray(c.items) && c.items.every(validItem));
  if (!valid) throw new Error('Not a TV Launcher backup.');
}

// An imported backup wins over the cloud copy on the next sync.
export function replace(data) {
  assertValid(data);
  const now = Date.now();
  const next = clean(data);
  next.deleted = { ...library.deleted };
  // Older backups have no shortcuts, so the current ones stay.
  next.shortcuts = data.shortcuts ? next.shortcuts.map((s) => ({ ...s, updatedAt: now })) : library.shortcuts;
  Object.keys(library.items).forEach((key) => { if (!next.items[key]) next.deleted[key] = now; });
  library.collections.forEach((c) => { if (!next.collections.some((n) => n.id === c.id)) next.deleted[`list:${c.id}`] = now; });
  Object.entries(next.items).forEach(([key, item]) => { item.updatedAt = now; delete next.deleted[key]; });
  next.collections.forEach((c) => { c.updatedAt = now; delete next.deleted[`list:${c.id}`]; });
  library = next;
  commit();
}

const changedAt = (r) => r.updatedAt || r.watchedAt || r.addedAt || 0;
// Key order is normalised because the database does not preserve it.
export const fingerprint = (value) => JSON.stringify(value, (_, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));

// Newest change wins per title and per list; deletions are remembered.
export function mergeLibraries(local, remote) {
  const deleted = { ...local.deleted };
  Object.entries(remote.deleted || {}).forEach(([k, t]) => { deleted[k] = Math.max(t, deleted[k] || 0); });
  const newest = (a, b) => (!a || (b && changedAt(b) > changedAt(a)) ? b : a);
  const alive = (key, r) => !(key in deleted) || deleted[key] < changedAt(r);

  const items = {};
  new Set([...Object.keys(local.items), ...Object.keys(remote.items)]).forEach((key) => {
    const winner = newest(local.items[key], remote.items[key]);
    if (alive(key, winner)) items[key] = winner;
  });
  const lists = new Map();
  [...local.collections, ...remote.collections].forEach((c) => lists.set(c.id, newest(lists.get(c.id), c)));
  const collections = [...lists.values()]
    .filter((c) => alive(`list:${c.id}`, c))
    .sort((a, b) => b.id.localeCompare(a.id));
  // Each slot keeps its latest edit, including a removal.
  const theirs = cleanShortcuts(remote.shortcuts);
  const shortcuts = cleanShortcuts(local.shortcuts).map((mine, i) => newest(mine, theirs[i]));
  return { items, collections, deleted, shortcuts };
}

export const snapshot = () => clean(JSON.parse(JSON.stringify(library)));
export const isEmpty = () => !all().length && !library.collections.length && !library.shortcuts.some((s) => s.url);

export function mergeRemote(remote) {
  assertValid(remote);
  const merged = mergeLibraries(library, remote);
  if (fingerprint(merged) !== fingerprint(library)) {
    library = merged;
    commit();
  }
  return snapshot();
}
