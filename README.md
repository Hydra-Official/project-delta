# delta

A standalone Next.js App Router and TypeScript entertainment hub. The workspace started empty. Movies and TV share a catalog, and each of the other two categories has its own discovery adapter.

## Run locally

Use a recent Node.js release (22.12+ recommended) with npm. From the project directory run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production build run `npm run build` followed by `npm start`.

## Network access

Production listens on all IPv4 interfaces at the port supplied by the host in `PORT` (default 3000). On a trusted local network, open `http://<server-lan-ip>:3000`. For public access, configure a Node.js web service with `npm ci && npm run build` as its build command and `npm start` as its start command. Route its public HTTPS endpoint to the application port and set provider credentials in the host’s environment. Binding a private machine to all interfaces alone does not create an internet address.

The app runs without a private key. The homepage movie collections require a TMDB credential and `DEMO_MODE=false`. Public providers run live by default. Search and detail pages can still use labeled samples when credentials are missing. Each section displays its own availability or demo label. TMDB credits are in **About delta**. External embeds and outbound links need the internet.

## Configure providers

Keep your existing `.env.local` and TMDB token. For a new installation, copy `.env.example` to `.env.local`, fill in the settings you need, and restart Next.js. Keep private keys out of the repository and avoid the `NEXT_PUBLIC_` prefix. The browser calls same-origin catalog routes. Player origins are visible in the browser and must be public HTTPS origins without credentials.

| Adapter                                                                     | How to enable it                                                           | Behavior                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [TMDB](https://developer.themoviedb.org/docs/authentication-application)    | Set `TMDB_READ_TOKEN` or `TMDB_API_KEY` (v3). The token takes priority.    | [Movie search](https://developer.themoviedb.org/reference/search-movie), TV search, discovery, images, details and YouTube trailers. Regional [watch options](https://developer.themoviedb.org/reference/movie-watch-providers) credit JustWatch. |
| [VidSrc](https://vidsrc.io/vidsrc/docs/)                                    | Defaults to `VIDSRC_BASE_URL=https://vidsrc.io`. No key.                   | Default player. Queries the title or episode info endpoint, handles a confirmed missing source, and passes the preferred subtitle language via `ds_lang`.                                                                                         |
| [VidBolt](https://vidbolt.pro/)                                             | Defaults to the documented `VIDBOLT_BASE_URL=https://vidbolt.xyz`. No key. | Alternate movie and TV iframe using TMDB IDs. Availability is unconfirmed until the provider accepts the request.                                                                                                                                 |
| [AniList](https://docs.anilist.co/guide/auth/)                              | No key for public GraphQL queries.                                         | Titles, posters and stream links when listed. Check viewing rights and dubs on the linked service.                                                                                                                                                |
| [YouTube](https://developers.google.com/youtube/registering_an_application) | Enable YouTube Data API v3 and set `YOUTUBE_API_KEY`.                      | [Video search](https://developers.google.com/youtube/v3/docs/search/list) requests embeddable results. Provider [iframes](https://developers.google.com/youtube/player_parameters) work independently of discovery credentials.                   |

Use `off` instead of either player origin to disable it. With both disabled, full playback is marked unavailable and any trailer remains accessible. VidSrc loads directly and may open ad tabs. VidBolt and YouTube embeds use browser restrictions that block popups and redirects of the delta page. The hub loads these frames only after a playback action. Use providers and media you have permission to offer. Before hosting publicly, review service terms, replace demo artwork as needed, and set request limits for your API quotas.

## Provider settings

Open the gear icon and select **Provider settings** or visit [the settings page](http://localhost:3000/settings/providers). This page is read-only. Change server settings in the environment and restart the app. Checks run in parallel and may be cached for up to 15 minutes.

- **Connected** means the server received the expected response for the check. VidSrc checks title information and VidBolt checks an embed response for one real movie. Neither guarantees playback for a particular title.
- **Unavailable** means the check failed, timed out or returned an unexpected response. An HTTP 403 is an access denial.
- **Not Configured** means a required credential or reviewed API client is missing.
- **Disabled** means the service is switched off or demo mode skips its live checks.

### Optional adapters

| Adapter | Server flag | Intended capability |
| --- | --- | --- |
| MovieBox | `MOVIEBOX_ENABLED` | Movie and TV search, playback and verified dubs |
| Castle | `CASTLE_ENABLED` | Movie and TV catalog and playback |
| AnimeSalt | `ANIMESALT_ENABLED` | Anime discovery and viewing options |
| ReAnime | `REANIME_ENABLED` | Anime filters and counts |
| Ravok | `RAVOK_ENABLED` | Verified audio information |

All five ship disabled. Their separate modules register capabilities only. No authorized API contracts were available, so the modules make no network calls and an enable flag alone cannot activate them. The TMDB token stays with TMDB.

To integrate a service, obtain provider authorization and a documented schema. Implement the relevant methods of `Binding` in `lib/providers/optional.ts` in the provider's server module, validate real responses and pass that client as the second argument of `adapter`. Use service-specific server credentials, timeouts and a check that fails on denial. Add contract tests before enabling the flag. Never derive streams from guessed URLs. Movie results must map to verified TMDB IDs. Embeds must match the exact movie or episode path and an approved HTTPS origin. A Tamil dubbed page needs explicit confirmations for each movie and region. A title-level language report cannot establish playback tracks for another episode.

## Walkthrough

1. Press **/** to focus search. Try **Dune**, then open **Dune: Part Two** and choose **Watch trailer**. Select **Watch** to open the first responsive player. **Watch Trailer** in the featured banner opens the title’s trailer, when available. **More Info** opens its detail page.
2. Try **Leo**, **லியோ**, **Vikram** or **விக்ரம்**. Choose the Tamil language filter, switch categories, or use the globe to change the India default. Search runs concurrently across the selected catalogs. Each section loads and fails independently. Providers may recognize different spellings.
3. Search for **Naruto** and follow a viewing link, or open an embedded video in Videos. Escape closes a dialog.
4. Bookmark any result, then open **My Library**. The browser saves bookmarks and the latest 60 distinct history entries in local storage. History records opening a player or provider. Cross-origin players cannot reliably confirm viewing time. Clearing site data clears the library.

Use **View All** for any collection or result group. Movie and anime pages use page numbers and YouTube uses provider page tokens. The URL keeps the selected collection, filters, and page. The homepage uses TMDB Discover with India as the default region and puts Tamil originals first in the featured banner. Trending uses Discover’s popularity order. Latest Releases covers the past 90 days, and Upcoming looks 180 days ahead. Tamil Original uses the original-language filter for discovery only. Tamil Dubbed shows an empty state until a playback provider can confirm title-specific Tamil audio.

Language and region depend on provider support. TMDB filters by original language and uses the region for discovery and availability. YouTube treats language as a relevance preference. Titles without known audio languages can still appear. The samples include Tamil and Latin aliases. There is no general transliteration engine.

## Automatic playback

**Watch** checks the configured VidSrc and VidBolt players in parallel for the selected movie or episode. Delta opens one frame for the first successful HTML response. This measures server response time, not video buffering speed. Verified additional sources are fallbacks. A failed check or 12-second frame loading timeout allows another source to take over. **Retry** starts a fresh check. Demo mode uses deterministic player order without live checks.

Cross-origin frames can display errors without notifying Delta. Use **Try another source** if the frame loads but the video fails. Switching providers can reset playback position. [VidSrc documents](https://vidsrc.io/vidsrc/docs/) that its official domains require pressing play inside the embed even with autoplay requested.

## Video quality

After **Watch**, VidSrc shows the best reported resolution for that exact movie or episode, such as **Up to 1080p**. This label does not indicate the current stream resolution. On supported VidBolt mobile embeds, open the player settings to load the available levels. Delta sends the selected HLS index or source quality name back to the same frame. A single level appears as a label. When no levels are reported, check the player settings.

## Audio language

delta shows **Available Audio Languages** when VidBolt reports playable tracks. On supported mobile embeds, open Settings inside VidBolt to load its current options. delta selects a reported Tamil track first, then a track the provider identifies as original. Track changes are sent to the same player without reloading it. The provider controls whether playback position is preserved.

VidSrc and VidBolt sessions that do not report track information show **Audio languages available inside player**. Subtitle controls stay separate. The catalog does not infer playback audio from TMDB metadata.

## Verification

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

With Chromium already installed, set `CHROMIUM_PATH` to its executable instead of installing another browser. Playwright starts the production build on port 3116, forces demo data, and intercepts external frames. Provider tests use simulated API responses. Browser tests simulate VidBolt track reports, including late and withdrawn tracks. The browser tests cover collections, filtering, pagination, carousel controls, search, playback selection, the library, mobile layout, and error recovery. Live TMDB checks also confirmed the movie rows and Action catalog pagination.

Separate live checks confirmed TMDB search and movie details using the locally configured read token, AniList discovery, and actual YouTube trailer playback. VidSrc returned title information and rendered a play control. Full movie playback was not confirmed. VidBolt returned HTTP 403 in this environment. YouTube Data API discovery uses samples until an API key is supplied. Mobile checks used Chromium at a 390-pixel viewport.

## Sources and maintenance

Adapters live under `lib/providers`. The catalog handler is `app/api/catalog/[kind]/route.ts`. Film pages use `/movie/{tmdbId}` and `/tv/{tmdbId}?season=1&episode=1`.

Demo artwork comes from the corresponding TMDB, AniList and YouTube entries. Artwork remains with the respective rights holders. This product uses the TMDB API but is not endorsed or certified by TMDB.
