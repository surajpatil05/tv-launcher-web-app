import { API, REGION, SERVICES } from './config.js';
import { getKey } from './storage.js';

const cache = new Map();

// After a refresh, the browser's HTTP cache must check with TMDB before reusing a response.
let revalidate = false;

export const clearCache = () => {
  cache.clear();
  revalidate = true;
};

// Identical requests share one promise, so no list is downloaded twice.
export function tmdb(path, params = {}) {
  const key = getKey();
  if (!key) return Promise.reject(new Error('Add your TMDB credential in Settings.'));
  const url = new URL(API + path);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });
  const id = url.toString();
  if (!cache.has(id)) {
    const headers = {};
    if (key.length > 40) headers.Authorization = `Bearer ${key}`;
    else url.searchParams.set('api_key', key);
    const request = fetch(url, { headers, cache: revalidate ? 'no-cache' : 'default' }).then((res) => {
      if (!res.ok) throw new Error(res.status === 401 ? 'TMDB rejected the key.' : `TMDB error ${res.status}.`);
      return res.json();
    });
    request.catch(() => cache.delete(id));
    cache.set(id, request);
  }
  return cache.get(id);
}

export function normalise(raw, mediaType, providers = []) {
  return {
    id: raw.id,
    mediaType,
    title: raw.title || raw.name || 'Untitled',
    poster: raw.poster_path || null,
    backdrop: raw.backdrop_path || null,
    overview: raw.overview || '',
    date: raw.release_date || raw.first_air_date || '',
    rating: raw.vote_average || null,
    popularity: raw.popularity || 0,
    language: raw.original_language || '',
    providers: [...providers],
  };
}

const isoDate = (offsetDays = 0) => new Date(Date.now() + offsetDays * 864e5).toLocaleDateString('en-CA');

export const genres = async (type) => (await tmdb(`/genre/${type}/list`)).genres || [];

// TMDB has no "added to platform" date, so "fresh" means recently released or aired.
const MOVIE_WINDOW_DAYS = 90;
const SERIES_WINDOW_DAYS = 30;
const SOAP_NEWS_TALK = '10766,10763,10767';

function freshParams(type) {
  if (type === 'movie') {
    return { 'primary_release_date.gte': isoDate(-MOVIE_WINDOW_DAYS), 'primary_release_date.lte': isoDate() };
  }
  // air_date matches episodes, so new seasons of older series are included.
  return { 'air_date.gte': isoDate(-SERIES_WINDOW_DAYS), 'air_date.lte': isoDate(), without_genres: SOAP_NEWS_TALK };
}

async function providerIds(service, type) {
  const { results = [] } = await tmdb(`/watch/providers/${type}`, { watch_region: REGION });
  return results.filter((p) => service.match.test(p.provider_name)).map((p) => p.provider_id);
}

export async function discover(service, type, { fresh = false, language = '', genre = '', year = '', page = 1 } = {}) {
  const ids = await providerIds(service, type);
  if (!ids.length) return [];
  const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
  let genreId = '';
  if (genre) {
    genreId = (await genres(type)).find((g) => g.name === genre)?.id;
    if (!genreId) return [];
  }
  const { results = [] } = await tmdb(`/discover/${type}`, {
    watch_region: REGION,
    with_watch_providers: ids.join('|'),
    with_watch_monetization_types: 'flatrate|free|ads',
    sort_by: 'popularity.desc',
    ...(fresh ? freshParams(type) : { [`${dateField}.lte`]: isoDate() }),
    [type === 'movie' ? 'primary_release_year' : 'first_air_date_year']: year,
    with_original_language: language,
    with_genres: genreId,
    page,
    'vote_count.gte': fresh ? 0 : language || year ? 1 : 5,
  });
  return results.map((r) => normalise(r, type, [service.label]));
}

const EROTIC_KEYWORDS = ['erotic movie', 'erotica', 'erotic thriller', 'erotic drama', 'erotic romance', 'eroticism'];
// Anything about minors is excluded from the 18+ row, along with animation and family content.
const MINOR_KEYWORDS = ['teenager', 'teenage girl', 'teenage boy', 'teen movie', 'teenage love', 'teenage sexuality',
  'high school', 'high school student', 'schoolgirl', 'coming of age', 'child', 'childhood', 'underage', 'lolita', 'pedophilia', 'anime'];
const MINOR_TEXT = /\b(child|children|teen|teens|teenage|teenager|school ?(girl|boy)|high school|minor|underage|([1-9]|1[0-7])[- ]year[- ]old)\b/i;
const NOT_FOR_ADULT_ROW = '16,10751,10762';

// Keyword ids are looked up by exact name, so none are hard coded.
async function keywordIds(names) {
  const found = await Promise.all(names.map(async (name) => {
    const { results = [] } = await tmdb('/search/keyword', { query: name });
    return results.find((k) => k.name.toLowerCase() === name)?.id;
  }));
  return found.filter(Boolean);
}

// A failed exclusion lookup rejects the whole request, so the row never shows unfiltered.
export async function discoverErotic(service, type, language = '', page = 1) {
  const [ids, include, exclude] = await Promise.all([
    providerIds(service, type), keywordIds(EROTIC_KEYWORDS), keywordIds(MINOR_KEYWORDS)]);
  if (!ids.length || !include.length || !exclude.length) return [];
  const { results = [] } = await tmdb(`/discover/${type}`, {
    watch_region: REGION,
    with_watch_providers: ids.join('|'),
    with_watch_monetization_types: 'flatrate|free|ads',
    with_keywords: include.join('|'),
    without_keywords: exclude.join(','),
    without_genres: NOT_FOR_ADULT_ROW,
    with_original_language: language,
    include_adult: false,
    sort_by: 'popularity.desc',
    page,
  });
  return results
    .filter((r) => !r.adult && !MINOR_TEXT.test(`${r.title || r.name} ${r.overview}`))
    .map((r) => normalise(r, type, [service.label]));
}

// One entry per title, carrying every platform it appeared under.
export function merge(items) {
  const unique = new Map();
  items.forEach((item) => {
    const key = `${item.mediaType}:${item.id}`;
    if (!unique.has(key)) unique.set(key, { ...item, providers: [...item.providers] });
    else unique.get(key).providers = [...new Set([...unique.get(key).providers, ...item.providers])];
  });
  return [...unique.values()];
}

export async function providersFor(item) {
  const { results } = await tmdb(`/${item.mediaType}/${item.id}/watch/providers`);
  const region = results?.[REGION] || {};
  const names = [...(region.flatrate || []), ...(region.free || []), ...(region.ads || [])].map((p) => p.provider_name);
  return SERVICES.filter((s) => names.some((n) => s.match.test(n))).map((s) => s.label);
}

const withProviders = (items) => Promise.all(items.map(async (item) => ({
  ...item, providers: await providersFor(item).catch(() => []),
})));

export async function search(query) {
  const { results = [] } = await tmdb('/search/multi', { query, include_adult: false });
  return withProviders(results
    .filter((r) => (r.media_type === 'movie' || r.media_type === 'tv') && (r.poster_path || r.backdrop_path))
    .slice(0, 8)
    .map((r) => normalise(r, r.media_type)));
}

export async function searchFranchises(query) {
  const { results = [] } = await tmdb('/search/collection', { query });
  return results.slice(0, 5).map((r) => ({ id: r.id, name: r.name }));
}

export async function franchiseParts(id) {
  const { parts = [] } = await tmdb(`/collection/${id}`);
  return withProviders(parts
    .sort((a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999'))
    .map((p) => normalise(p, 'movie')));
}

// Best first. Several are kept because some videos refuse to play inside other sites.
const rankTrailers = (videos = []) => videos
  .filter((v) => v.site === 'YouTube' && /trailer|teaser/i.test(v.type))
  .sort((a, b) => Number(b.type === 'Trailer') - Number(a.type === 'Trailer')
    || (b.published_at || '').localeCompare(a.published_at || ''))
  .map((v) => v.key)
  .slice(0, 3);

const pickTrailer = (videos) => rankTrailers(videos)[0];

export async function upcomingTrailers() {
  const { results = [] } = await tmdb('/discover/movie', {
    region: REGION,
    with_release_type: '2|3',
    'release_date.gte': isoDate(1),
    'release_date.lte': isoDate(150),
    sort_by: 'popularity.desc',
  });
  const found = await Promise.all(results.slice(0, 16).map(async (raw) => {
    const videos = await tmdb(`/movie/${raw.id}/videos`, { include_video_language: 'en,hi,ta,te,ml,kn,null' })
      .catch(() => ({}));
    const video = pickTrailer(videos.results);
    return video ? { ...normalise(raw, 'movie'), video } : null;
  }));
  return found.filter(Boolean).slice(0, 10);
}

export async function trailersFor(item) {
  const { results } = await tmdb(`/${item.mediaType}/${item.id}/videos`, { include_video_language: 'en,hi,ta,te,ml,kn,null' });
  return rankTrailers(results);
}

export async function details(item) {
  const data = await tmdb(`/${item.mediaType}/${item.id}`, { append_to_response: 'credits,videos' });
  return {
    overview: data.overview,
    rating: data.vote_average,
    genres: (data.genres || []).map((g) => g.name),
    runtime: data.runtime,
    seasons: data.number_of_seasons,
    episodes: data.number_of_episodes,
    cast: (data.credits?.cast || []).slice(0, 8).map((c) => c.name),
    video: pickTrailer(data.videos?.results),
  };
}

// Titles that can be watched in India are listed first.
export async function recommendations(item, page = 1) {
  const { results = [] } = await tmdb(`/${item.mediaType}/${item.id}/recommendations`, { page });
  const found = await withProviders(results
    .filter((r) => r.poster_path && !r.adult)
    .map((r) => normalise(r, item.mediaType)));
  return found.sort((a, b) => Number(!!b.providers.length) - Number(!!a.providers.length));
}

export async function hasNewEpisode(item) {
  const data = await tmdb(`/tv/${item.id}`);
  const aired = data.last_episode_to_air?.air_date;
  return !!aired && aired >= isoDate(-14);
}
