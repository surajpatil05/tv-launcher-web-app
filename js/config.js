export const API = 'https://api.themoviedb.org/3';
export const IMG = 'https://image.tmdb.org/t/p/';
export const REGION = 'IN';

const q = encodeURIComponent;

// match: TMDB provider name. url: official search page for a title.
export const SERVICES = [
  { id: 'netflix', label: 'Netflix', match: /^netflix( standard with ads)?$/i,
    url: (t) => `https://www.netflix.com/search?q=${q(t)}` },
  { id: 'prime', label: 'Prime Video', match: /^amazon prime video( with ads)?$/i,
    url: (t) => `https://www.primevideo.com/search/?phrase=${q(t)}` },
  { id: 'hotstar', label: 'JioHotstar', match: /hotstar/i,
    url: (t) => `https://www.hotstar.com/in/explore?search_query=${q(t)}` },
  { id: 'appletv', label: 'Apple TV', match: /^apple tv(\+| plus)?$/i,
    url: (t) => `https://tv.apple.com/in/search?term=${q(t)}` },
  { id: 'youtube', label: 'YouTube', match: /^youtube( free| premium)?$/i,
    url: (t) => `https://www.youtube.com/results?search_query=${q(t)}` },
  { id: 'mxplayer', label: 'MX Player', match: /mx player/i,
    url: (t) => `https://www.mxplayer.in/search?q=${q(t)}` },
];

export const GOLDMINES_URL = 'https://www.youtube.com/@goldminestelefilms';

export const LANGUAGES = [
  ['hi', 'Hindi'], ['en', 'English'], ['ta', 'Tamil'], ['te', 'Telugu'], ['ml', 'Malayalam'], ['kn', 'Kannada'],
];

export const serviceByLabel = (label) => SERVICES.find((s) => s.label === label || s.match.test(label));
