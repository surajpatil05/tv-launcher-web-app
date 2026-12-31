// Automatic two-way sync of the library (see supabase/schema.sql).
import { accessToken, api, completeSignIn, isConfigured, loadProfile, session, signOut } from './auth.js';
import { load, save } from './storage.js';
import * as store from './store.js';
import { toast } from './ui.js';

const DELAY = 2000;
let running = null;
let queued = false;
let timer;
let state = '';

export const status = () => state;

function report(text) {
  state = text;
  document.dispatchEvent(new CustomEvent('cloud'));
}

async function run() {
  const current = session();
  const token = await accessToken();
  const rows = await api('/rest/v1/launcher_library?select=data', { method: 'GET', token });
  const remote = rows?.[0]?.data;
  const local = remote ? store.mergeRemote(remote) : store.snapshot();
  if (remote && store.fingerprint(local) === store.fingerprint(remote)) return;
  await api('/rest/v1/launcher_library?on_conflict=user_id', {
    token,
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: { user_id: current.user.id, data: local, updated_at: new Date().toISOString() },
  });
}

export function syncNow() {
  if (!isConfigured() || !session()) return Promise.resolve(false);
  if (running) {
    queued = true;
    return running;
  }
  report('Syncing\u2026');
  running = run()
    .then(() => {
      report(`Synced at ${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`);
      return true;
    })
    .catch((e) => {
      console.debug('sync failed', e);
      report(e.message);
      return false;
    })
    .finally(() => {
      running = null;
      if (queued) {
        queued = false;
        schedule();
      }
    });
  return running;
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(syncNow, DELAY);
}

// Stops one account's library from silently merging into another.
async function claimDevice() {
  const owner = `${session().url}:${session().user.id}`;
  const previous = load('tvSyncOwner', null);
  if (previous && previous !== owner && !store.isEmpty()
    && !window.confirm(`This device holds another account's library. Merge it into ${session().user.email}?`)) {
    await signOut();
    return;
  }
  save('tvSyncOwner', owner);
}

export async function startSync() {
  try {
    if (await completeSignIn()) {
      await claimDevice();
      if (session()) toast(`Signed in as ${session().user.email}`);
    }
  } catch (e) {
    console.debug('sign in failed', e);
    toast(`Sign in failed: ${e.message}`);
  }
  document.addEventListener('library', schedule);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
  window.addEventListener('online', schedule);
  await syncNow();
  await loadProfile().catch((e) => console.debug('profile load failed', e));
}
