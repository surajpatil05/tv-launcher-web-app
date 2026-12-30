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
- New releases per platform: movies from the last 90 days, series with episodes aired in the last 30 days.
- Top 10, movie and series rows with platform, language, genre and year filters.
- Voice search where the browser supports it. Brave usually does not; use the keyboard mic.
- Search, details page (cast, rating, seasons, trailer).
- Queued (with Up next), Currently watching, Watched, Lists and Recently opened.
- Lists with cover collage, add titles inside a list, one-tap film series import.
- New-episode marker on saved series.
- Settings: hide platforms, default language, autoplay, backup, optional sync.
- Installable to the home screen. Phone, tablet and desktop layouts.

## Deploy your own copy on Vercel
The free Hobby plan is enough for personal use.

1. **Fork** this repository on GitHub (top right, **Fork**).
2. Sign in at https://vercel.com with your GitHub account.
3. Click **Add New > Project**, pick your fork and click **Import**. Give Vercel access to the repository if asked.
4. Keep the defaults: Framework Preset **Other**, no build command, no output directory, no environment variables.
5. Click **Deploy**, then open the `.vercel.app` address.
6. Get a free TMDB credential at https://www.themoviedb.org/settings/api.
7. In the launcher, open **Settings > TMDB account** and paste the API key or read access token.

The key is stored only in your browser, so enter it once per device. Do not commit it or add it to the code.

Every push to your production branch redeploys. Other branches get preview addresses, which by default require a Vercel login.

## Run locally
```
git clone https://github.com/surajpatil05/tv-launcher-web-app.git
cd tv-launcher-web-app
npx serve .
```
Opening `index.html` as a file does not work. Paste your TMDB credential in Settings.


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
| `js/home.js`, `featured.js`, `trailers.js` | Home screen |
| `js/watchlist.js`, `picker.js`, `details.js`, `settings.js` | Pages and dialogs |
| `js/tmdb.js` | TMDB requests, cached |
| `js/store.js`, `storage.js`, `sync.js` | Saved data |
| `js/voice.js` | Voice search |
| `js/player.js`, `preview.js` | Trailer player and hover preview |
| `js/config.js`, `ui.js`, `remote.js` | Platforms, shared UI, arrow keys |

## Limitations
- Availability comes from TMDB's JustWatch data, is region-specific and can be out of date.
- Links open a service's search for the title. A sign-in or one more tap may be needed. Apple TV and MX Player search links are unverified.
- Watched and Currently watching are set by you; services do not share watch history.

## Data
Titles come from the TMDB API (region India). Platform availability is supplied by JustWatch and can lag. TMDB does not publish the date a title was added to a platform.

## Attribution
Streaming availability data by JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.
