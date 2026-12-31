# TV Launcher

A TV-style discovery launcher for Netflix, Prime Video, JioHotstar, Apple TV, YouTube and MX Player, with a personal library. It links out to each service; it does not play or host video.

Live: https://tv-launcher-web.vercel.app

## Screenshots
Demo data: the titles and artwork are made up.

![Home screen with the featured banner and app tiles](docs/screenshots/home.jpg)

| Search with quick actions | Watchlist |
| --- | --- |
| ![Search results with Watchlist and Watching buttons](docs/screenshots/search.jpg) | ![Library with the Up next row](docs/screenshots/watchlist.jpg) |

| Settings | Phone |
| --- | --- |
| ![Settings dialog](docs/screenshots/settings.jpg) | <img src="docs/screenshots/mobile.jpg" alt="Home screen on a phone" width="260"> |

## Recommended browser: Brave
Brave Shields blocks many web ads and trackers, so opening titles and trailers is cleaner. It is not a guarantee: ads inserted into the video stream by a service, including ad-supported plans, can still appear.

## Features
- "Featured for you" carousel of the latest movies across platforms, advancing every 3 seconds.
- Upcoming trailers with muted preview; tap to open on YouTube.
- Hover or focus a poster for a muted trailer with unmute. Click the video for YouTube, the poster for the platform. On touch screens use the play button on the poster.
- TV-style layout: platform tabs, app tiles, full-width hero, clock and full screen.
- New releases per platform: movies from the last 90 days, series with episodes aired in the last 30 days.
- Top 10, movie and series rows with platform, language, genre and year filters.
- Optional 18+ row of erotic-tagged titles at the end of Home. Off by default, switched on in Settings.
- Voice search. Uses the browser's speech service, or an on-device Whisper model where there is none (Brave).
- Search, details page (cast, rating, seasons, trailer, More like this).
- Queued (with Up next), Currently watching, Watched, Lists and Recently opened.
- Lists with cover collage, add titles inside a list, one-tap film series import.
- New-episode marker on saved series.
- Settings: hide platforms, default language, autoplay, backup, Google sign-in sync.
- Installable to the home screen. Phone, tablet and desktop layouts.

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
No key or setup is needed. Allow microphone access when asked. In browsers without a speech service the first use downloads a Whisper model, which is then cached.

## Run locally
```
git clone https://github.com/surajpatil05/tv-launcher-web-app.git
cd tv-launcher-web-app
npx serve .
```
Opening `index.html` as a file does not work. Paste your TMDB credential in Settings.


## Sync between devices (optional)
Sign in with Google and your watchlist, Watching, Watched and lists sync on their own. The TMDB key and settings stay on each device.

1. Create a free Supabase project. Free projects pause after a period of inactivity.
2. Run `supabase/schema.sql` in the SQL editor.
3. In Google Cloud, create an OAuth client of type **Web application**. Add your site as an authorised JavaScript origin, and the callback URL shown on Supabase's Google provider page as an authorised redirect URI. While the consent screen is in testing, add each user as a test user.
4. In Supabase, enable **Authentication > Sign In / Providers > Google** with that client ID and secret.
5. In **Authentication > URL Configuration**, set the Site URL and add your site to the redirect URLs.
6. On your site, open **Settings > Sync across devices**, enter the project URL and publishable (anon) key, then **Sign in with Google**. Repeat this step on each device.

To spare visitors the setup, the site owner can fill `SYNC_DEFAULT` in `js/config.js`. Row level security keeps each account's data private. Never use the `service_role` or secret key.

## Project layout
| Path | Purpose |
|---|---|
| `js/app.js` | Startup, navigation, search |
| `js/home.js`, `featured.js`, `trailers.js`, `adult.js` | Home screen |
| `js/watchlist.js`, `picker.js`, `details.js`, `settings.js` | Pages and dialogs |
| `js/tmdb.js` | TMDB requests, cached |
| `js/store.js`, `storage.js` | Saved data and merge rules |
| `js/auth.js`, `sync.js`, `cloud.js` | Google sign-in, sync, its settings |
| `js/voice.js`, `whisper.js`, `whisper.worker.js` | Voice search |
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
