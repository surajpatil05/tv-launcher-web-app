import { SERVICES, LANGUAGES } from './config.js';
import { getKey, setKey, settings, saveSettings } from './storage.js';
import * as store from './store.js';
import * as sync from './sync.js';
import { el, button, external, dialog, toast } from './ui.js';

const fail = (e) => { console.debug('settings action failed', e); toast(e.message); };

export function showSettings(reload) {
  let changed = false;
  const current = settings();

  const key = el('input', { type: 'password', autocomplete: 'off', placeholder: getKey() ? 'Saved. Paste to replace' : 'TMDB key or read token', ariaLabel: 'TMDB credential' });
  key.onchange = () => { if (key.value.trim()) { setKey(key.value.trim()); changed = true; } };

  const platforms = SERVICES.map((s) => {
    const box = el('input', { type: 'checkbox', checked: !current.hidden.includes(s.id) });
    box.onchange = () => {
      const hidden = settings().hidden.filter((id) => id !== s.id);
      saveSettings({ hidden: box.checked ? hidden : [...hidden, s.id] });
      changed = true;
    };
    return el('label', { className: `pill ${s.id}` }, box, el('span', { textContent: s.label }));
  });

  const language = el('select', { ariaLabel: 'Default language' }, el('option', { value: '', textContent: 'All languages' }),
    ...LANGUAGES.map(([value, textContent]) => el('option', { value, textContent })));
  language.value = current.language;
  language.onchange = () => { saveSettings({ language: language.value }); changed = true; };

  const autoplay = el('input', { type: 'checkbox', className: 'switch', checked: current.autoplay });
  autoplay.onchange = () => { saveSettings({ autoplay: autoplay.checked }); changed = true; };

  const adult = el('input', { type: 'checkbox', className: 'switch', checked: current.adult });
  adult.onchange = () => {
    if (adult.checked && !window.confirm('Show 18+ titles? Confirm that you are 18 or older.')) {
      adult.checked = false;
      return;
    }
    saveSettings({ adult: adult.checked });
    changed = true;
  };

  const file = el('input', { type: 'file', accept: 'application/json', hidden: true });
  file.onchange = async () => {
    if (!file.files[0] || !window.confirm('Replace the library on this device?')) return;
    try {
      store.replace(JSON.parse(await file.files[0].text()));
      toast('Backup imported');
    } catch (e) { fail(e); }
    file.value = '';
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' }));
    el('a', { href: url, download: 'tv-launcher-backup.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const saved = sync.config();
  const field = (placeholder, value, type = 'text') => el('input', { placeholder, value, type, ariaLabel: placeholder, autocomplete: 'off' });
  const url = field('Supabase project URL', saved.url);
  const anonKey = field('Supabase anon key', saved.anonKey);
  const email = field('Email', saved.email, 'email');
  const password = field('Password (not stored)', '', 'password');
  const creds = () => ({ url: url.value.trim(), anonKey: anonKey.value.trim(), email: email.value.trim(), password: password.value });

  const group = (title, ...children) => el('section', { className: 'group' }, el('h3', { textContent: title }), ...children);
  const setting = (label, hint, control) => el('label', { className: 'setting' },
    el('span', {}, el('strong', { textContent: label }), el('small', { textContent: hint })), control);

  const node = dialog('settings', el('h2', { textContent: 'Settings' }),
    group('Your platforms', el('div', { className: 'pills' }, ...platforms)),
    group('Playback and discovery',
      setting('Default language', 'Used on the home screen', language),
      setting('Trailer previews', 'Autoplay muted', autoplay),
      setting('18+ row', 'Erotic titles, shown at the end of Home', adult)),
    group('TMDB account', key,
      external('https://www.themoviedb.org/settings/api', { textContent: 'Get a free key' })),
    group('Backup',
      el('div', { className: 'toolbar' }, button('Export', download, { className: 'btn' }), button('Import', () => file.click(), { className: 'btn' }), file),
      el('details', {}, el('summary', { textContent: 'Sync between devices (optional)' }),
        url, anonKey, email, password,
        el('div', { className: 'toolbar' },
          button('Push this device', async () => {
            try { await sync.push(creds(), JSON.parse(store.exportData())); toast('Pushed to cloud'); } catch (e) { fail(e); }
          }, { className: 'btn' }),
          button('Pull from cloud', async () => {
            if (!window.confirm('Replace the library on this device with the cloud copy?')) return;
            try { store.replace(await sync.pull(creds())); toast('Pulled from cloud'); } catch (e) { fail(e); }
          }, { className: 'btn' })))),
    el('div', { className: 'tip' },
      el('strong', { textContent: 'Recommended browser: Brave' }),
      el('p', { textContent: 'Brave Shields blocks many ads and trackers. Ads built into a video stream can still appear.' }),
      external('https://brave.com/download/', { textContent: 'Get Brave' })));
  node.onclose = () => {
    node.remove();
    if (changed) reload();
  };
}
