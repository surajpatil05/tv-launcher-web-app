// Add titles to a collection, or create one from a whole film series.
import * as store from './store.js';
import { search, searchFranchises, franchiseParts } from './tmdb.js';
import { el, button, dialog, image, toast } from './ui.js';

function searchBox(placeholder, run, initial = []) {
  const results = el('div', { className: 'results' }, ...initial);
  const input = el('input', { type: 'search', placeholder, ariaLabel: placeholder });
  let ticket = 0;
  let timer;
  input.oninput = () => {
    clearTimeout(timer);
    const mine = ++ticket;
    const query = input.value.trim();
    if (query.length < 2) return results.replaceChildren(...initial);
    timer = setTimeout(async () => {
      let nodes;
      try {
        nodes = await run(query);
      } catch (e) {
        console.debug('search failed', e);
        nodes = [el('p', { textContent: e.message })];
      }
      if (mine === ticket) results.replaceChildren(...(nodes.length ? nodes : [el('p', { textContent: 'No match.' })]));
    }, 320);
    return undefined;
  };
  return [input, results];
}

export function pickTitles(collectionId) {
  const row = (item) => {
    const label = () => (store.inCollection(collectionId, item) ? 'Added \u2713' : 'Add');
    const add = button(label(), () => {
      store.toggleInCollection(collectionId, item);
      add.textContent = label();
    }, { className: 'btn' });
    return el('div', { className: 'result' }, image(item.poster, 'w92'),
      el('span', { textContent: `${item.title} ${item.date?.slice(0, 4) || ''}` }), add);
  };
  dialog('picker', el('h2', { textContent: 'Add titles' }),
    ...searchBox('Search movies and series', async (q) => (await search(q)).map(row), store.all().map(row)));
}

export function importFranchise(done) {
  const node = dialog('picker', el('h2', { textContent: 'Import a film series' }),
    ...searchBox('Series name, e.g. Baahubali', async (query) => (await searchFranchises(query)).map((f) =>
      button(f.name, async () => {
        const parts = await franchiseParts(f.id).catch((e) => { console.debug('import failed', e); return []; });
        if (!parts.length) return toast('Could not import that series');
        const created = store.createCollection(f.name, parts);
        node.close();
        return done(created.id);
      }, { className: 'btn wide' }))));
}
