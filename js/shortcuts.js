// Floating bubbles that open the user's own streaming sites.
import * as store from './store.js';
import { safeUrl } from './links.js';
import { el, button, external, dialog, toast } from './ui.js';

const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

// The site's own icons are tried first; Google's icon service is the last resort.
function iconSources(url) {
  const { origin, hostname } = new URL(url);
  return [`${origin}/apple-touch-icon.png`, `${origin}/favicon.ico`,
    `https://www.google.com/s2/favicons?sz=128&domain=${encodeURIComponent(hostname)}`];
}

// The first letter stays on the bubble until an icon has loaded.
function addIcon(bubble, url) {
  const sources = iconSources(url);
  const icon = el('img', { className: 'site-icon', alt: '', referrerPolicy: 'no-referrer' });
  const next = () => {
    const src = sources.shift();
    if (src) icon.src = src;
    else {
      console.debug('no icon found', url);
      icon.remove();
    }
  };
  icon.onerror = next;
  icon.onload = () => {
    // The icon service answers unknown sites with a tiny placeholder globe.
    if (sources.length === 0 && icon.naturalWidth <= 16) icon.remove();
    else bubble.classList.add('has-icon');
  };
  bubble.append(icon);
  next();
}

function edit(index) {
  const current = store.shortcuts()[index];
  const name = el('input', { value: current.name, maxLength: 16, placeholder: 'Name', ariaLabel: 'Name', autocomplete: 'off' });
  const link = el('input', { value: current.url, type: 'text', inputMode: 'url', placeholder: 'https://example.com', ariaLabel: 'Link', autocomplete: 'off', spellcheck: false });
  const error = el('p', { className: 'form-error', ariaLive: 'polite' });
  const save = el('button', { type: 'submit', className: 'btn solid', textContent: 'Save' });
  const remove = current.url ? button('Remove', () => {
    store.setShortcut(index, { name: '', url: '' });
    node.close();
    toast('Shortcut removed');
  }, { className: 'btn danger' }) : null;
  const form = el('form', { className: 'shortcut-form' }, name, link, error, el('div', { className: 'toolbar' }, save, remove));
  const node = dialog('shortcut', form);
  node.querySelector('.dialog-head').prepend(el('h2', { textContent: current.url ? 'Edit shortcut' : 'Add shortcut' }));
  form.onsubmit = (e) => {
    e.preventDefault();
    const typed = link.value.trim();
    const url = safeUrl(typed.includes('://') ? typed : `https://${typed}`);
    if (!name.value.trim() || !url) {
      error.textContent = 'Enter a name and an https link.';
      return;
    }
    store.setShortcut(index, { name: name.value.trim(), url });
    node.close();
    toast('Shortcut saved');
  };
}

export function setupShortcuts() {
  const list = el('div', { className: 'bubbles', inert: true });
  const toggle = button('', (e) => {
    setOpen(!host.classList.contains('open'));
    // Keyboard and remote users land on the first bubble.
    if (e.detail === 0 && host.classList.contains('open')) list.querySelector('.bubble').focus();
  }, { className: 'fab', ariaLabel: 'Shortcuts', ariaExpanded: 'false' });
  toggle.innerHTML = PLUS;
  const scrim = el('div', { className: 'fab-scrim' });
  const host = el('div', { className: 'shortcuts' }, list, toggle);

  function setOpen(open) {
    host.classList.toggle('open', open);
    scrim.classList.toggle('open', open);
    list.inert = !open;
    toggle.ariaExpanded = String(open);
  }

  function pick(index) {
    setOpen(false);
    edit(index);
  }

  function render() {
    list.replaceChildren(...store.shortcuts().map((item, i) => {
      const bubble = item.url
        ? external(item.url, { className: 'bubble', ariaLabel: `Open ${item.name}`, textContent: item.name[0].toUpperCase(), onclick: () => setOpen(false) })
        : button('', () => pick(i), { className: 'bubble empty', ariaLabel: 'Add shortcut' });
      if (item.url) addIcon(bubble, item.url);
      else bubble.innerHTML = PLUS;
      const label = button(item.url ? item.name : 'Add link', () => pick(i), {
        className: 'bubble-label', ariaLabel: item.url ? `Edit ${item.name}` : 'Add shortcut' });
      if (item.url) label.append(el('span', { textContent: '\u270e', ariaHidden: 'true' }));
      bubble.oncontextmenu = (e) => { e.preventDefault(); pick(i); };
      const row = el('div', { className: 'bubble-row' }, label, bubble);
      row.style.setProperty('--i', i);
      return row;
    }));
  }

  scrim.onclick = () => setOpen(false);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !host.classList.contains('open')) return;
    setOpen(false);
    toggle.focus();
  });
  document.addEventListener('library', render);
  render();
  document.body.append(scrim, host);
}
