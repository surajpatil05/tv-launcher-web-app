// Loads further pages of a row, skipping titles that are already in it.
const MAX_PAGES = 15; // caps memory use on low-powered TVs
const key = (item) => `${item.mediaType}:${item.id}`;

export function pager(first, fetchPage, toNode) {
  const seen = new Set(first.map(key));
  let page = 1;
  let empty = 0;

  // Resolves with new nodes, or null when the row has nothing more.
  return async () => {
    if (page >= MAX_PAGES || empty >= 2) return null;
    const items = await fetchPage(page + 1);
    page += 1;
    const added = items.filter((item) => !seen.has(key(item)));
    added.forEach((item) => seen.add(key(item)));
    empty = added.length ? 0 : empty + 1;
    return added.map(toNode);
  };
}
