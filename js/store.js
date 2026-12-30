// Library state. Keeps the original storage key and item shape so saved data survives.
import { load, save } from './storage.js';

const KEY = 'tvLauncherLibraryV1';

function clean(data) {
  return { items: data?.items || {}, collections: data?.collections || [] };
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
  } else {
    library.items[key] = {
      addedAt: Date.now(),
      ...record(item),
      ...library.items[key],
      status,
      upNext: false,
      ...(status === 'watched' ? { watchedAt: Date.now() } : {}),
    };
  }
  commit();
}

export function toggleUpNext(item) {
  const saved = entry(item);
  if (!saved) return;
  saved.upNext = !saved.upNext;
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
  const created = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, items: items.map(record) };
  library.collections.unshift(created);
  commit();
  return created;
}

export function renameCollection(id, name) {
  collection(id).name = name;
  commit();
}

export function deleteCollection(id) {
  library.collections = library.collections.filter((c) => c.id !== id);
  commit();
}

export function toggleInCollection(id, item) {
  const target = collection(id);
  if (!target) return;
  target.items = inCollection(id, item)
    ? target.items.filter((x) => itemKey(x) !== itemKey(item))
    : [...target.items, record(item)];
  commit();
}

export const exportData = () => JSON.stringify(library, null, 2);

export function replace(data) {
  const validItem = (i) => i && i.id != null && typeof i.title === 'string';
  const valid = data && typeof data.items === 'object' && Array.isArray(data.collections)
    && Object.values(data.items).every(validItem)
    && data.collections.every((c) => c.id && typeof c.name === 'string' && Array.isArray(c.items) && c.items.every(validItem));
  if (!valid) throw new Error('Not a TV Launcher backup.');
  library = clean(data);
  commit();
}
