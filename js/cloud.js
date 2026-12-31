// Settings section for Google sign-in and the Supabase connection.
import * as auth from './auth.js';
import * as sync from './sync.js';
import { load } from './storage.js';
import { el, button, external, toast } from './ui.js';

const fail = (e) => { console.debug('cloud action failed', e); toast(e.message); };

async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch (e) { fail(e); }
}

const copySql = async () => {
  try {
    const res = await fetch('supabase/schema.sql');
    if (!res.ok) throw new Error('Could not read supabase/schema.sql');
    await copy(await res.text(), 'SQL copied');
  } catch (e) { fail(e); }
};

function connection(render) {
  const own = load('tvSync', {});
  const field = (label, value) => el('input', { placeholder: label, ariaLabel: label, value: value || '', autocomplete: 'off', spellcheck: false });
  const url = field('Supabase project URL', own.url);
  const key = field('Publishable (anon) key', own.anonKey);
  const save = (u, k, message) => {
    try {
      auth.saveConfig(u, k);
      toast(message);
      render();
    } catch (e) { fail(e); }
  };
  const step = (...content) => el('li', {}, ...content);

  return el('details', { open: !auth.isConfigured() },
    el('summary', { textContent: 'Connect your own Supabase (free)' }),
    el('ol', { className: 'steps' },
      step('Create a project at ', external('https://supabase.com/dashboard', { textContent: 'supabase.com' }), '.'),
      step('Run the setup SQL in the SQL Editor. ', button('Copy SQL', copySql, { className: 'quick' })),
      step('Authentication > Sign In / Providers > Google: enable it with a client ID and secret from ',
        external('https://console.cloud.google.com/auth/clients', { textContent: 'Google Cloud' }), '.'),
      step('Authentication > URL Configuration: add this site as a redirect URL. ',
        button('Copy site URL', () => copy(auth.redirectUrl(), 'URL copied'), { className: 'quick' })),
      step('Paste the project URL and publishable key below.')),
    url, key,
    el('div', { className: 'toolbar' },
      button('Save connection', () => save(url.value, key.value, 'Connection saved'), { className: 'btn' }),
      own.url ? button('Disconnect', () => save('', '', 'Disconnected'), { className: 'btn danger' }) : null));
}

export function cloudGroup() {
  const body = el('div', {});
  const state = el('p', { className: 'meta', role: 'status' });
  const paint = () => { state.textContent = sync.status(); };

  function render() {
    const user = auth.session()?.user;
    const account = user
      ? [el('p', { textContent: `Signed in as ${user.email}` }),
        el('div', { className: 'toolbar' },
          button('Sync now', () => sync.syncNow(), { className: 'btn solid' }),
          button('Sign out', async () => { await auth.signOut(); render(); }, { className: 'btn' }))]
      : [el('p', { className: 'meta', textContent: auth.isConfigured()
          ? 'Your watchlist and lists will follow you to every signed-in device.'
          : 'Connect Supabase below to turn on Google sign-in.' }),
        el('div', { className: 'toolbar' },
          button('Sign in with Google', () => auth.signInWithGoogle().catch(fail), { className: 'btn solid', disabled: !auth.isConfigured() }))];
    paint();
    body.replaceChildren(...account, state, connection(render));
  }

  render();
  document.addEventListener('cloud', paint);
  const section = el('section', { className: 'group' }, el('h3', { textContent: 'Sync across devices' }), body);
  section.dispose = () => document.removeEventListener('cloud', paint);
  return section;
}
