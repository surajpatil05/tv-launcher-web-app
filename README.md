# TV Launcher

A TV-style discovery launcher for Netflix, Prime Video, JioHotstar, Apple TV, YouTube and MX Player, with a personal library. It links out to each service; it does not play or host video.

Live: https://tv-launcher-web.vercel.app

## Screenshots
Captured from the live app. All titles, posters and artwork belong to their respective owners and appear only to illustrate the app. Data from TMDB and JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB. Rights holders can open an issue to have an image removed.

![Home screen with the featured banner and app tiles](docs/screenshots/home.jpg)

| Top 10 and rows | Details view |
| --- | --- |
| ![Top 10 row, filters and platform rows](docs/screenshots/rows.jpg) | ![Full details view with watch and library buttons](docs/screenshots/details.jpg) |

| Search with quick actions | Watchlist |
| --- | --- |
| ![Search results with Watchlist and Watching buttons](docs/screenshots/search.jpg) | ![Library with queued titles](docs/screenshots/watchlist.jpg) |

| Settings | Phone |
| --- | --- |
| ![Settings dialog](docs/screenshots/settings.jpg) | <img src="docs/screenshots/mobile.jpg" alt="Home screen on a phone" width="260"> |

## Recommended browser: Brave
Brave Shields blocks many web ads and trackers, so opening titles and trailers is cleaner. It is not a guarantee: ads inserted into the video stream by a service, including ad-supported plans, can still appear.

## Features

### Home
- "Featured for you" banner of the latest movies across platforms, advancing every 3 seconds.
- Upcoming trailers with a muted preview; tap to open on YouTube.
- Top 10, movie and series rows with platform, language, genre and year filters.
- New releases per platform: movies from the last 90 days, series with episodes aired in the last 30 days.
- Rows load more titles as you scroll, up to what TMDB has for that filter.
- Optional "Mature Audience · 18+" row (erotic-tagged titles) at the end of Home. Off by default.

### Titles
- Click or tap a heart to add to the watchlist.
- Desktop and tablet: a popup with a muted trailer, then a full details view.
- Phone: the details view opens directly.
- Details view: trailer, platform buttons, Watchlist, Watching and Watched, cast, genres and an extending "More like this" grid.

### Search
- Search with quick Watchlist and Watching actions.
- Voice search. Chrome, Edge and Safari use the browser's speech service. Brave runs speech recognition on the device (English).

### Library
- Queued (with Up next), Currently watching, Watched, Lists and Recently opened.
- Lists with cover collage, adding titles inside a list and one-tap film series import.
- New-episode marker on saved series.
- Backup export and import, and optional Google sign-in sync.

### Shortcuts
- A floating button holds four links to sites you choose (HTTPS only), with their icons. They sync with the library.

### Devices
- TV-style layout: platform tabs, app tiles, full-width banner, clock and full screen.
- Glass arrows on rows and the banner for mouse users; swipe on touch screens.
- Phone: bottom navigation with full Watchlist and Profile pages.
- TV remote and keyboard: arrow keys move focus, Enter selects.
- Navigation sounds, on by default on Android TV and switchable in Settings.
- Smooth wheel scrolling on desktop.
- Installable to the home screen.

### Settings
- Hide platforms, default language, trailer autoplay and navigation sounds.

## Setup
You need a free GitHub, Vercel and TMDB account.

### 1. Get your own copy
Open the repository on GitHub and click **Fork**.

### 2. Host it on Vercel
1. Sign up at https://vercel.com/signup with **Continue with GitHub** and choose the free Hobby plan.
2. Click **Add New > Project**.
3. Find your fork and click **Import**. If it is missing, choose **Adjust GitHub App Permissions** and allow the repository.
4. Keep the defaults: Framework Preset **Other**, no build command, no output directory, no environment variables.
5. Click **Deploy**, then open the `.vercel.app` address.

Every push to your production branch redeploys. Other branches get preview addresses, which by default require a Vercel login.

### 3. Create a TMDB account and API key
1. Sign up at https://www.themoviedb.org/signup.
2. Open the verification email and confirm your address, then log in.
3. Go to https://www.themoviedb.org/settings/api (profile menu > **Settings** > **API**).
4. Request a key, choose **Developer** (personal, non-commercial use) and accept the terms.
5. Fill in the form. For the application URL, use your `.vercel.app` address.
6. Copy either the **API Key** or the **API Read Access Token**.

### 4. Add the key to the web app
Open your site, click the gear (**Settings**), paste the value under **TMDB account** and close the dialog.

The key is stored only in your browser, so enter it once per device. Never commit it or add it to the code.

### Voice search
No key or setup is needed. Allow microphone access when asked. Brave has no speech service, so there [tinyasr](https://github.com/dkaraush/tinyasr) (Apache 2.0) runs inside the page. The first tap downloads about 35 MB; after that the audio is processed on your device.

## Run locally
```
git clone https://github.com/surajpatil05/tv-launcher-web-app.git
cd tv-launcher-web-app
npx serve .
```
Opening `index.html` as a file does not work. Paste your TMDB credential in Settings.


## Sync between devices (optional)
Sign in with Google and your watchlist, Watching, Watched and lists sync on their own. The TMDB key and settings stay on each device.

**Forked this repo? First empty `url` and `anonKey` in `SYNC_DEFAULT` (`js/config.js`). They point to the author's project.**

1. **Supabase:** [create a free project](https://supabase.com/dashboard). Free projects pause after a period of inactivity.
2. **Table:** run `supabase/schema.sql` in the [SQL editor](https://supabase.com/dashboard/project/_/sql/new).
3. **Google consent screen:** set up [Branding](https://console.cloud.google.com/auth/branding) and [Audience](https://console.cloud.google.com/auth/audience). While in testing, add each user as a test user.
4. **Google client:** under [Clients](https://console.cloud.google.com/auth/clients), create a **Web application** client. Redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
5. **Provider:** paste the client ID and secret into [Supabase > Google](https://supabase.com/dashboard/project/_/auth/providers).
6. **Redirects:** in [URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration), set Site URL to your own site address and add it again followed by `/**`. This project uses `https://tv-launcher-web.vercel.app` and `https://tv-launcher-web.vercel.app/**`; replace them with yours.
7. **Connect:** copy the project URL and publishable key from [API keys](https://supabase.com/dashboard/project/_/settings/api-keys) into `SYNC_DEFAULT`, or into **Settings > Sync across devices** on each device.

Row level security keeps each account's data private. Never commit the Google client secret, the Supabase `service_role` or secret key, or your TMDB key.

## Project layout
| Path | Purpose |
|---|---|
| `js/app.js` | Startup, navigation, search |
| `js/home.js`, `featured.js`, `trailers.js`, `adult.js` | Home screen |
| `js/glide.js` | Eased row paging |
| `js/shortcuts.js`, `links.js` | Floating bubbles for your own sites, synced with the library |
| `js/momentum.js`, `vendor/lenis/` | Coasting mouse wheel scroll ([Lenis](https://github.com/darkroomengineering/lenis), MIT) |
| `js/watchlist.js`, `picker.js`, `details.js`, `settings.js` | Pages and dialogs |
| `js/tmdb.js` | TMDB requests, cached |
| `js/store.js`, `storage.js` | Saved data and merge rules |
| `js/auth.js`, `sync.js`, `cloud.js` | Google sign-in, sync, its settings |
| `js/voice.js` | Voice search |
| `js/pager.js` | Loads more titles as a row is scrolled |
| `js/asr.js`, `js/asr.worker.js`, `js/pcm.worklet.js` | On-device speech recognition |
| `vendor/tinyasr/` | tinyasr WebAssembly build and licence |
| `js/profile.js` | Profile picture |
| `js/player.js`, `preview.js` | Trailer player and hover preview |
| `js/config.js`, `ui.js`, `remote.js` | Platforms, shared UI and row arrows, remote keys |
| `js/sound.js` | Remote navigation sounds, on by default on Android TV |

## Limitations
- Availability comes from TMDB's JustWatch data, is region-specific and can be out of date.
- Links open a service's search for the title. A sign-in or one more tap may be needed. Apple TV and MX Player search links are unverified.
- Watched and Currently watching are set by you; services do not share watch history.

## Data
Titles come from the TMDB API (region India). Platform availability is supplied by JustWatch and can lag. TMDB does not publish the date a title was added to a platform.

## Attribution
Streaming availability data by JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.

## License

MIT. See [LICENSE](LICENSE). The license covers this code only, not TMDB data or images, or any platform's name or logo.

This project is not affiliated with or endorsed by Netflix, Prime Video, JioHotstar, Apple TV, YouTube or MX Player. All trademarks belong to their owners.
