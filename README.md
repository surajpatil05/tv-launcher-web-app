# TV Launcher

A responsive web-based streaming discovery launcher for finding movies and TV shows across supported streaming services, managing a personal watchlist, and organising titles into collections.

## Screenshots

<!-- Add screenshots here when available. -->
<!-- ![Discover](screenshots/discover.png) -->
<!-- ![Search](screenshots/search.png) -->
<!-- ![Watchlist](screenshots/watchlist.png) -->

## Features

- Discover recently released movies and TV shows available in India.
- Browse Netflix, Prime Video, and JioHotstar listings.
- Search the TMDB catalogue for movies and TV shows.
- See streaming provider badges on titles when provider data is available.
- Add titles to a persistent local watchlist using the heart button.
- Organise titles into Queued and Watched sections.
- Mark titles as Up Next, mark them watched, or remove them from the queue.
- Create named collections and add titles to them later.
- Responsive layouts for phones, tablets, and desktops.
- Open a title in a streaming provider's search page in a new tab.
- Configure your own TMDB API key or API Read Access Token.

## Getting Started

### Requirements
- A modern browser with JavaScript enabled.
- A TMDB account and API credential.

### Clone the repository
```bash
git clone https://github.com/surajpatil05/tv-launcher-web-app.git
cd tv-launcher-web-app
```

Open `index.html` directly, or run a local server such as VS Code Live Server.

### Get a TMDB API credential
1. Create an account at [TMDB](https://www.themoviedb.org/signup).
2. Open [TMDB API settings](https://www.themoviedb.org/settings/api).
3. Request API access and complete the application details.
4. Copy either the API Key (v3 Auth) or API Read Access Token (v4 Auth).

### Configure the launcher
1. Open the application in your browser.
2. Select **API key**.
3. Paste your TMDB key or read access token and save it.
4. Refresh the catalogue if needed.

The credential is stored in the browser's local storage. This is a client-side application, so credentials are not secret and should not be committed to source control or shared publicly.

## Using the launcher

- **Discover:** Browse recent movies and shows, or filter by streaming provider.
- **Search:** Search for a title and view provider availability where TMDB supplies it.
- **Watchlist:** Use the heart icon to add or remove a title. Queued titles can be marked Up Next, marked watched, or unqueued.
- **Watched:** Keep a manual record of titles you have completed.
- **Lists:** Create collections for franchises, trilogies, genres, or any theme. Add saved titles to a collection from Search or Queued.
- **Open a title:** Selecting a title opens the first matching supported provider's search page in a new tab. Provider catalogues and URLs can change, so the exact title may still need to be selected on that service.

## Data and privacy

Watchlist items and collections are stored locally in your browser using `localStorage`. They do not currently sync between devices. Clearing browser site data can remove this information, so an export/import backup feature is a useful future enhancement.

Streaming availability is region-specific and supplied by TMDB's JustWatch integration. Availability can change and may require a separate subscription.

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- TMDB API

## Roadmap

- Export/import and cloud synchronisation for the personal library.
- Rich title details, genres, ratings, and sorting.
- More providers and more reliable deep links where available.
- Improved TV remote navigation and accessibility.
- Better offline, loading, and API error handling.

## Credits and disclaimer

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data is provided through TMDB's JustWatch integration. This is an independent project and is not affiliated with Netflix, Amazon Prime Video, or JioHotstar.

See [LICENSE](LICENSE) for license information.
