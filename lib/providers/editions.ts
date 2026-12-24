import type { Item } from '../model'

// Publisher-supplied single-language embed codes, keyed by exact TMDB path.
// Source: Share > Embed Code on each translated publisher page listed in README.
// Keep each ID bound to exactly one language. Never infer an edition from TMDB.
type Release = { provider: string; tamilDubbed: boolean; tracks: Record<string, string> }
const releases: Record<string, Release> = {
  'movie/45139': {
    provider: 'Jesus Film Project',
    tamilDubbed: true,
    tracks: {
      ta: 'xeC8hni1L2WHvXnBJu8tcLTzQGIkYMujEoItNefx9bo',
      en: 't8pLYo01Du7rV015FV3H2HreiuLpebO9a19dEPnn4ioyw',
      hi: 'mV2d02Qi7hKz4ZtayZML9EbPqaRNVX016XDa1WgvuhGyg',
      te: '5ACv01TdiyeUrUSAp1IdK5z01orj01pXKlLRKZT6017lfFo',
      ml: 'YPQxfJ15sj69Lt76f6RqRuDW00T3weXraqL700YbW95yQ',
      kn: 'M006lSRJUxnO01sdl00WWNXsBPPrmQjS02fWeldCDjY5WfQ',
    },
  },
  'movie/264742': {
    provider: 'Jesus Film Project',
    tamilDubbed: true,
    tracks: {
      ta: 'YAv01FB5nnJx41imKDoa3lmeMS1SVKHJeZ02ZOmpk012SU',
      en: 'K02xSL8UgW5tui492I1w4ZAdp2Qk9esqSmjtWLcWjf5I',
      hi: 'F8I2Q0201VbaFBYJJyw02WzJEk1b6DMqyQ91mEvIJ8G01KQ',
      te: 'IwTACgRjGob3HWNhhgfr3qfcTTGNeAE28EKEwr8xBg8',
      ml: 'R8xPI02lD3n00zRMaFDaFHEyZgNPNmYv9y8kJSTPMiSsk',
      kn: 'A00LkGJeA02dhxES19HIELYpFWM4ZDhm6pBKK02w4RSy5A',
    },
  },
  'movie/158682': {
    provider: 'Jesus Film Project',
    tamilDubbed: true,
    tracks: {
      ta: 'RY4bUfZLgl021IjV3XFfpK7z4M4tMTCFsZXkBDQmW5s8',
      en: 'iN00Cyzt9pd6Ny5haa2tH2GV02qGOOUH7Z01SSZTGzV701c',
      hi: 'tpH8Rem02yVEx2zN601sZ3AqbZkwUrjwEDfthIdC01jF7Y',
      te: 'cFAGvXB9cxoLJYqIOW5BisGhkWV9mjlgRQgPhmGZlM4',
      ml: '1ZSYE2FdYlSKrjL8zdSeag022tsGRkKmHG77Gg02Urnfs',
      kn: '9GTgPhv1vZ025cKfOGt3e3tFsHQH009XtWFsokDnmkvL4',
    },
  },
}
export const editionsEnabled =
  process.env.DEMO_MODE !== 'true' && process.env.PUBLISHER_AUDIO !== 'off'
export type Edition = { provider: string; code: string; label: string; url: string }
const languages = new Intl.DisplayNames(['en'], { type: 'language' })
export async function verifiedEditions(path: string): Promise<Edition[]> {
  const release = releases[path]
  if (!editionsEnabled || !release) return []
  const results = await Promise.allSettled(
    Object.entries(release.tracks).map(async ([code, id]) => {
      const r = await fetch('https://stream.mux.com/' + id + '.m3u8', {
        signal: AbortSignal.timeout(4500),
        redirect: 'error',
        next: { revalidate: 300 },
      })
      if (!r.ok) throw Error('Edition unavailable')
      const manifest = await r.text()
      if (
        !manifest.startsWith('#EXTM3U') ||
        !/^#EXT-X-STREAM-INF:.*mp4a.*RESOLUTION=/m.test(manifest)
      )
        throw Error('Missing audio or video')
      return {
        provider: release.provider,
        code,
        label: code === 'ta' ? 'Tamil (தமிழ்)' : languages.of(code) || code,
        url: 'https://player.mux.com/' + id,
      }
    }),
  )
  return results
    .flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
    .sort((a, b) => Number(b.code === 'ta') - Number(a.code === 'ta'))
}

export async function labelMovies<T extends { items: Item[] }>(data: T): Promise<T> {
  const items = await Promise.all(
    data.items.map(async (item) => {
      if (item.type !== 'movie' || item.sample) return item
      const editions = await verifiedEditions('movie/' + item.id)
      return editions.length
        ? {
            ...item,
            audioLabels: editions.map((e) => e.label),
            audioCodes: editions.map((e) => e.code),
            audioChecked: Date.now(),
          }
        : item
    }),
  )
  return { ...data, items }
}
export function dubbedIds() {
  return editionsEnabled
    ? Object.keys(releases)
        .filter(
          (path) =>
            path.startsWith('movie/') && releases[path].tamilDubbed && releases[path].tracks.ta,
        )
        .map((path) => path.slice(6))
    : []
}
