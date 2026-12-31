// Google sign-in through the user's Supabase project, using OAuth with PKCE.
import { SYNC_DEFAULT } from './config.js';
import { load, save } from './storage.js';

const SESSION = 'tvSession';
const VERIFIER = 'tvPkce';

const changed = () => document.dispatchEvent(new CustomEvent('account'));
const profile = (user) => ({ id: user.id, email: user.email, avatar: user.user_metadata?.avatar_url || '' });

export function config() {
  const own = load('tvSync', {});
  return own.url && own.anonKey ? { url: own.url, anonKey: own.anonKey } : SYNC_DEFAULT;
}
export const isConfigured = () => !!(config().url && config().anonKey);

function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  try {
    return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role';
  } catch {
    return false;
  }
}

// Empty values disconnect. Changing the project always signs out.
export function saveConfig(url, anonKey) {
  const clean = url.trim().replace(/\/+$/, '');
  const key = anonKey.trim();
  if (clean || key) {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(clean)) throw new Error('Enter your https://<project>.supabase.co URL.');
    if (!key) throw new Error('Enter the publishable (anon) key.');
    if (isSecretKey(key)) throw new Error('That is a secret key. Use the publishable (anon) key.');
  }
  save('tvSync', { url: clean, anonKey: key });
  save(SESSION, null);
  changed();
}

export const session = () => {
  const saved = load(SESSION, null);
  return saved && saved.url === config().url ? saved : null;
};

export async function api(path, { method = 'POST', body, token, headers = {} } = {}) {
  const { url, anonKey } = config();
  const res = await fetch(`${url}${path}`, {
    method,
    headers: { apikey: anonKey, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) {
    let detail = '';
    try { const e = JSON.parse(text); detail = e.message || e.msg || e.error_description || ''; } catch { detail = ''; }
    throw Object.assign(new Error(detail || `Sync failed (${res.status}).`), { status: res.status });
  }
  return text ? JSON.parse(text) : null;
}

function store(data) {
  save(SESSION, {
    url: config().url,
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
    user: profile(data.user),
  });
  changed();
}

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const redirectUrl = () => `${location.origin}${location.pathname}`;

export async function signInWithGoogle() {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  save(VERIFIER, verifier);
  const query = new URLSearchParams({ provider: 'google', redirect_to: redirectUrl(), code_challenge: challenge, code_challenge_method: 's256' });
  location.assign(`${config().url}/auth/v1/authorize?${query}`);
}

// Finishes the redirect back from Google. Returns true when a new session was created.
export async function completeSignIn() {
  const params = new URLSearchParams(location.search);
  const verifier = load(VERIFIER, null);
  const code = params.get('code');
  const error = params.get('error_description') || params.get('error');
  if (!verifier || (!code && !error)) return false;
  save(VERIFIER, null);
  history.replaceState(null, '', redirectUrl());
  if (error) throw new Error(error);
  store(await api('/auth/v1/token?grant_type=pkce', { body: { auth_code: code, code_verifier: verifier } }));
  return true;
}

// Refresh tokens are single use, so tabs take turns.
export function accessToken() {
  const refresh = async () => {
    const current = session();
    if (!current) throw new Error('Sign in to sync.');
    if (current.expires_at - Date.now() > 60000) return current.access_token;
    try {
      store(await api('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: current.refresh_token } }));
    } catch (e) {
      if (e.status === 400 || e.status === 401) save(SESSION, null);
      throw e;
    }
    return session().access_token;
  };
  return navigator.locks ? navigator.locks.request('tv-session', refresh) : refresh();
}

// Sessions saved before the picture was kept are filled in once.
export async function loadProfile() {
  const current = session();
  if (!current || current.user.avatar !== undefined) return;
  const user = await api('/auth/v1/user', { method: 'GET', token: await accessToken() });
  save(SESSION, { ...session(), user: profile(user) });
  changed();
}

export async function signOut() {
  const current = session();
  save(SESSION, null);
  changed();
  if (current) await api('/auth/v1/logout?scope=local', { token: current.access_token }).catch((e) => console.debug('sign out failed', e));
}
