// Validation for user-added shortcut links. Data from sync or a backup passes through here too.
export const SLOTS = 4;

export function safeUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' && url.hostname.includes('.') ? url.href : '';
  } catch {
    return '';
  }
}

export function cleanShortcuts(list) {
  return Array.from({ length: SLOTS }, (_, i) => {
    const raw = Array.isArray(list) ? list[i] : null;
    const url = safeUrl(raw?.url);
    const name = url ? String(raw.name || '').trim().slice(0, 16) : '';
    return { name, url: name ? url : '', updatedAt: Number(raw?.updatedAt) || 0 };
  });
}
