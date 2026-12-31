import { playSound } from './sound.js';
import { ADULT_ROW, SERVICES, LANGUAGES } from './config.js';
import { getKey, setKey, settings, saveSettings } from './storage.js';
import * as store from './store.js';
import { cloudGroup } from './cloud.js';
import { el, button, external, dialog, toast } from './ui.js';

const fail = (e) => { console.debug('settings action failed', e); toast(e.message); };

// Builds the settings sections once; the dialog and the phone page share them.
function buildSettings() {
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

  const sounds = el('input', { type: 'checkbox', className: 'switch', checked: current.sounds });
  sounds.onchange = () => { saveSettings({ sounds: sounds.checked }); playSound('select'); };

  const adult = el('input', { type: 'checkbox', className: 'switch', checked: current.adult });
  adult.onchange = () => {
    if (adult.checked && !window.confirm(`Show ${ADULT_ROW.title} titles? Confirm that you are 18 or older.`)) {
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

  const group = (title, ...children) => el('section', { className: 'group' }, el('h3', { textContent: title }), ...children);
  const setting = (label, hint, control) => el('label', { className: 'setting' },
    el('span', {}, el('strong', { textContent: label }), el('small', { textContent: hint })), control);

  const cloud = cloudGroup();
  const groups = [
    group('Your platforms', el('div', { className: 'pills' }, ...platforms)),
    group('Playback and discovery',
      setting('Default language', 'Used on the home screen', language),
      setting('Trailer previews', 'Autoplay muted', autoplay),
      setting('Navigation sounds', 'For TV remotes. On by default on Android TV', sounds),
      setting(ADULT_ROW.title, `${ADULT_ROW.subtitle}. Shown at the end of Home.`, adult)),
    group('TMDB account', key,
      external('https://www.themoviedb.org/settings/api', { textContent: 'Get a free key' })),
    group('Backup',
      el('div', { className: 'toolbar' }, button('Export', download, { className: 'btn' }), button('Import', () => file.click(), { className: 'btn' }), file)),
    el('div', { className: 'tip' },
      el('strong', { textContent: 'Recommended browser: Brave' }),
      el('p', { textContent: 'Brave Shields blocks many ads and trackers. Ads built into a video stream can still appear. Voice search in Brave runs on your device after a one-time download.' }),
      external('https://brave.com/download/', { textContent: 'Get Brave' })),
  ];
  const dispose = () => {
    cloud.dispose();
    return changed;
  };
  return { groups, cloud, dispose };
}

export function showSettings(reload) {
  const { groups, cloud, dispose } = buildSettings();
  // The account section sits above the closing tip.
  const node = dialog('settings', ...groups.slice(0, -1), cloud, groups.at(-1));
  node.querySelector('.dialog-head').prepend(el('h2', { textContent: 'Settings' }));
  node.onclose = () => {
    node.remove();
    if (dispose()) reload();
  };
}

// Full page version for phones, with the account first. Returns a function to call on leaving.
export function renderProfile(host, reload) {
  const { groups, cloud, dispose } = buildSettings();
  host.replaceChildren(el('div', { className: 'page-head' }, el('h1', { textContent: 'Profile' })), cloud, ...groups);
  return () => {
    const changed = dispose();
    host.replaceChildren();
    if (changed) reload();
  };
}
