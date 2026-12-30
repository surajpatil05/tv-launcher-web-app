# TV Launcher

A TV-style discovery launcher for Netflix, Prime Video, JioHotstar, Apple TV, YouTube and MX Player, with a personal library. It links out to each service; it does not play or host video.

Live: https://tv-launcher-web.vercel.app

## Recommended browser: Brave
Brave Shields blocks many web ads and trackers, so opening titles and trailers is cleaner. It is not a guarantee: ads inserted into the video stream by a service, including ad-supported plans, can still appear.

## Features
- "Featured for you" carousel of the latest movies across platforms, advancing every 3 seconds.
- Upcoming trailers with muted preview; tap to open on YouTube.
- Hover or focus a poster for a muted trailer with unmute. Click the video for YouTube, the poster for the platform. On touch screens use the play button on the poster.
- TV-style layout: platform tabs, app tiles, full-width hero, clock and full screen.
- Latest uploads from the Goldmines YouTube channel.
- Top 10, movie and series rows with platform, language, genre and year filters.
- Search, details page (cast, rating, seasons, trailer).
- Queued (with Up next), Currently watching, Watched, Lists and Recently opened.
- Lists with cover collage, add titles inside a list, one-tap film series import.
- New-episode marker on saved series.
- Settings: hide platforms, default language, autoplay, backup, optional sync.
- Installable to the home screen. Phone, tablet and desktop layouts.

## Setup
1. Get a free TMDB credential at https://www.themoviedb.org/settings/api.
2. Run locally with a static server, for example `npx serve .` (opening `index.html` as a file no longer works).
3. Open Settings and paste the API key or read access token. It stays in this browser.

The Goldmines row uses `api/goldmines.js`, a Vercel function. Locally use `vercel dev`; otherwise the row shows a channel link.

## Sync between devices (optional)
1. Create a free Supabase project. Free projects pause after a period of inactivity.
2. Run `supabase/schema.sql` in the SQL editor.
3. In Authentication, add a user with email and password.
4. In Settings, enter the project URL, anon key, email and password, then Push from one device and Pull on the other.

Sync is manual. Pull replaces the library on that device. Never use the `service_role` key here.

## Project layout
| Path | Purpose |
|---|---|
| `js/app.js` | Startup, navigation, search |
| `js/home.js`, `featured.js`, `trailers.js`, `goldmines.js` | Home screen |
| `js/watchlist.js`, `picker.js`, `details.js`, `settings.js` | Pages and dialogs |
| `js/tmdb.js` | TMDB requests, cached |
| `js/store.js`, `storage.js`, `sync.js` | Saved data |
| `js/player.js`, `preview.js` | Trailer player and hover preview |
| `js/config.js`, `ui.js`, `remote.js` | Platforms, shared UI, arrow keys |
| `api/goldmines.js` | YouTube feed proxy |

## Limitations
- Availability comes from TMDB's JustWatch data, is region-specific and can be out of date.
- Links open a service's search for the title. A sign-in or one more tap may be needed. Apple TV and MX Player search links are unverified.
- Watched and Currently watching are set by you; services do not share watch history.

## Attribution
Streaming availability data by JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.
