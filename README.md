# TV Launcher

A responsive, TV-inspired streaming discovery launcher for Netflix, Prime Video and JioHotstar, with a personal watchlist and collections.

## Features
- TV-style wide layout with a centred, live-searching header search bar and no separate Search tab.
- Search suggestions appear as you type and show matching movies and series.
- Platform showcase carousel with manually scrollable cards and automatic horizontal rotation.
- Top 10 popular titles combined across supported streaming platforms.
- Discover rows for movies and series, with language metadata covering Hindi, English, Tamil, Telugu, Malayalam and Kannada catalogue results.
- Provider badges, watchlist heart, and a dedicated Currently watching action on each poster.
- Queued, Currently watching, Watched and Lists library sections.
- Mark a title watched to move it into Watched and show a clickable toast notification.
- Create and manage named collections.
- Responsive desktop, tablet and mobile layout, plus keyboard focus navigation.

## Setup
1. Create a TMDB account and request an API credential at https://www.themoviedb.org/settings/api.
2. Open `index.html` directly or serve the folder with a local static server.
3. Select **API key**, paste a TMDB API key (v3) or API Read Access Token (v4), and save.
4. The credential and library are stored in this browser's local storage.

## Playback links
The launcher opens the selected title in the first matching supported provider's official search route in a new tab. TMDB's provider availability data does not reliably include title-specific playback deep links for every provider/title/region. A provider may require a sign-in, subscription, profile selection or one extra title selection. Direct playback is therefore not guaranteed.

## Data limitations
- Availability is region-specific and can change. Provider data comes from TMDB's JustWatch integration.
- Currently watching and watched states are manually maintained by the user.
- Watchlist and collections are stored locally and do not sync between devices. Clearing browser site data can remove them.
- The displayed Top 10 is ranked by TMDB popularity score across returned supported-provider results, not an official Netflix/Prime/Hotstar chart.
- Search is backed by TMDB and can return titles from multiple languages; language coverage depends on catalogue results.

## Technology and attribution
Vanilla HTML, CSS and JavaScript with the TMDB API. Streaming availability data by JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.
