// Optional manual sync with a Supabase project the user owns (see supabase/schema.sql).
// Manual push and pull avoids silent merge conflicts between devices.
import { load, save } from './storage.js';

export const config = () => load('tvSync', { url: '', anonKey: '', email: '' });

async function call(path, { body, token, method = 'POST', headers = {} } = {}) {
  const { url, anonKey } = config();
  const res = await fetch(`${url.replace(/\/$/, '')}${path}`, {
    method,
    headers: { apikey: anonKey, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Sync failed (${res.status}).`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

// The password is used once to get a token and is never stored.
async function signIn({ url, anonKey, email, password }) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)) throw new Error('Enter your https://<project>.supabase.co URL.');
  save('tvSync', { url, anonKey, email });
  const session = await call('/auth/v1/token?grant_type=password', { body: { email, password } });
  return { token: session.access_token, userId: session.user.id };
}

export async function push(credentials, data) {
  const { token, userId } = await signIn(credentials);
  await call('/rest/v1/launcher_library?on_conflict=user_id', {
    token,
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: { user_id: userId, data, updated_at: new Date().toISOString() },
  });
}

export async function pull(credentials) {
  const { token } = await signIn(credentials);
  const rows = await call('/rest/v1/launcher_library?select=data', { token, method: 'GET' });
  if (!rows?.length) throw new Error('Nothing in the cloud yet. Push from your main device first.');
  return rows[0].data;
}
