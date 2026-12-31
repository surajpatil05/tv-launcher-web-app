// Safe JSON access to localStorage (private mode and full quota can throw).
export function load(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch (e) {
    console.debug('storage read failed', key, e);
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.debug('storage write failed', key, e);
  }
}

// The TMDB key is stored as a plain string, as in earlier versions.
export function getKey() {
  try { return localStorage.getItem('tmdbKey') || ''; } catch { return ''; }
}

export function setKey(value) {
  try { localStorage.setItem('tmdbKey', value); } catch (e) { console.debug('storage write failed', e); }
}

const DEFAULTS = { hidden: [], language: '', autoplay: true, adult: false, sounds: true };
export const settings = () => ({ ...DEFAULTS, ...load('tvSettings', {}) });
export const saveSettings = (patch) => save('tvSettings', { ...settings(), ...patch });

export const recent = () => load('tvRecent', []);
export function addRecent(item) {
  const rest = recent().filter((i) => i.id !== item.id || i.mediaType !== item.mediaType);
  save('tvRecent', [item, ...rest].slice(0, 20));
}
