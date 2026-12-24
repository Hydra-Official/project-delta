import { watchmodeEnabled, checkWatchmode } from './watchmode'
import { editionsEnabled, verifiedEditions } from './editions'
import { defaults } from '../model'
import { extensions } from './registry'
import { checkTmdb } from './tmdb'
import { anilist } from './anilist'
import { vidSrc } from './vidsrc'
import { vidBolt } from './vidbolt'
import { request } from './http'

type State = 'Connected' | 'Unavailable' | 'Not Configured' | 'Disabled'
type Status = { name: string; purpose: string; state: State }
async function inspect(
  name: string,
  purpose: string,
  enabled: boolean,
  check?: () => Promise<boolean>,
): Promise<Status> {
  let state: State = 'Disabled'
  if (enabled) {
    if (!check) state = 'Not Configured'
    else {
      try {
        state = (await check()) ? 'Connected' : 'Unavailable'
      } catch {
        state = 'Unavailable'
      }
    }
  }
  return { name, purpose, state }
}

export async function providerStatus() {
  const live = process.env.DEMO_MODE !== 'true'
  const key = process.env.YOUTUBE_API_KEY
  // One existing TMDB title checks endpoint reachability only.
  const path = 'movie/693134'
  const bolt = vidBolt(path)
  return Promise.all([
    inspect(
      'TMDB',
      'Movie and TV metadata',
      live,
      process.env.TMDB_READ_TOKEN || process.env.TMDB_API_KEY ? checkTmdb : undefined,
    ),
    inspect('Watchmode', 'Regional streaming links', watchmodeEnabled, checkWatchmode),
    inspect('AniList', 'Anime catalog', live, async () => !(await anilist(defaults)).demo),
    inspect(
      'YouTube',
      'Video discovery',
      live,
      key
        ? async () => {
            const params = new URLSearchParams({
              key,
              part: 'id',
              chart: 'mostPopular',
              maxResults: '1',
            })
            const data = await request('https://www.googleapis.com/youtube/v3/videos?' + params)
            return typeof data.items?.[0]?.id === 'string'
          }
        : undefined,
    ),
    inspect(
      'VidSrc',
      'Playback • title information',
      live && process.env.VIDSRC_BASE_URL !== 'off',
      async () => !!(await vidSrc(path)).verified,
    ),
    inspect('VidBolt', 'Playback • embed response', live && !!bolt, async () => {
      const r = await fetch(bolt!, {
        signal: AbortSignal.timeout(4500),
        redirect: 'error',
        next: { revalidate: 600 },
      })
      return (
        r.ok &&
        !!r.headers.get('content-type')?.includes('text/html') &&
        /<video\b|<iframe\b|vidbolt/i.test(await r.text())
      )
    }),
    inspect(
      'Jesus Film Project',
      'Publisher audio editions via Mux',
      editionsEnabled,
      async () => (await verifiedEditions('movie/45139')).length > 0,
    ),
    ...extensions.map((p) =>
      inspect(
        p.name,
        p.purpose + (p.check ? '' : ' • Awaiting verified access'),
        live && p.enabled,
        p.check,
      ),
    ),
  ])
}
