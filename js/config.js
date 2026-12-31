// Shared sync project, so visitors sign in without any setup. Row level security protects the data.
// Only the publishable (anon) key belongs here, never the service_role or secret key.
export const SYNC_DEFAULT = {
  url: 'https://ypmbmlhnnveyntgroezc.supabase.co',
  anonKey: 'sb_publishable_S5r-AnFRoQqP8BCT5JSUQg_3zIad2vp',
};

export const API = 'https://api.themoviedb.org/3';
export const IMG = 'https://image.tmdb.org/t/p/';
export const REGION = 'IN';

const q = encodeURIComponent;

// match: TMDB provider name. url: official search page for a title.
export const SERVICES = [
  { id: 'netflix', label: 'Netflix', home: 'https://www.netflix.com/browse',
    match: /^netflix( standard with ads)?$/i,
    url: (t) => `https://www.netflix.com/search?q=${q(t)}` },
  { id: 'prime', label: 'Prime Video', home: 'https://www.primevideo.com/',
    match: /^amazon prime video( with ads)?$/i,
    url: (t) => `https://www.primevideo.com/search/?phrase=${q(t)}` },
  { id: 'hotstar', label: 'JioHotstar', home: 'https://www.hotstar.com/in/home',
    match: /hotstar/i,
    url: (t) => `https://www.hotstar.com/in/explore?search_query=${q(t)}` },
  { id: 'appletv', label: 'Apple TV', home: 'https://tv.apple.com/in',
    match: /^apple tv(\+| plus)?$/i,
    url: (t) => `https://tv.apple.com/in/search?term=${q(t)}` },
  { id: 'youtube', label: 'YouTube', home: 'https://www.youtube.com/',
    match: /^youtube( free| premium)?$/i,
    url: (t) => `https://www.youtube.com/results?search_query=${q(t)}` },
  { id: 'mxplayer', label: 'MX Player', home: 'https://www.mxplayer.in/',
    match: /mx player/i,
    url: (t) => `https://www.mxplayer.in/search?q=${q(t)}` },
];

export const LANGUAGES = [
  ['hi', 'Hindi'], ['en', 'English'], ['ta', 'Tamil'], ['te', 'Telugu'], ['ml', 'Malayalam'], ['kn', 'Kannada'],
];

export const serviceByLabel = (label) => SERVICES.find((s) => s.label === label || s.match.test(label));

export const ADULT_ROW = { title: 'Mature Audience · 18+', subtitle: 'Adult love stories and thrillers' };
