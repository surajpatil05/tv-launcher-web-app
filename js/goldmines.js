// Latest uploads from the Goldmines channel, via the serverless feed proxy.
import { GOLDMINES_URL } from './config.js';
import { el, external, shelf, section } from './ui.js';

export async function renderGoldmines(host) {
  const heading = 'Latest from Goldmines on YouTube';
  try {
    const res = await fetch('/api/goldmines');
    if (!res.ok) throw new Error(`feed ${res.status}`);
    const { videos } = await res.json();
    if (!videos.length) throw new Error('empty feed');
    host.replaceChildren(section(heading, shelf(videos.map((v) =>
      external(`https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`, { className: 'trailer' },
        el('div', { className: 'screen' }, el('img', { src: `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg`, alt: '', loading: 'lazy' })),
        el('strong', { textContent: v.title }),
        el('span', { textContent: new Date(v.published).toLocaleDateString('en-IN') }))), 'row trailers')));
  } catch (e) {
    console.debug('goldmines feed unavailable', e);
    host.replaceChildren(section(heading, external(`${GOLDMINES_URL}/videos`, { className: 'btn', textContent: 'Open the Goldmines channel' })));
  }
}
