import type { Filters } from '../model'
import type { MoviePage } from '../movie-sections'
import { extensions } from './registry'

// A reviewed catalog binding must verify Tamil dubbing for each specific
// movie and region before returning a page. Never infer dubs from metadata.
export async function verifiedTamilCatalog(filters: Filters, page: number): Promise<MoviePage> {
  const empty = { items: [], page, totalPages: 0, totalResults: 0 }
  const catalogs = extensions.flatMap((p) => (p.dubbed ? [p.dubbed] : []))
  for (const catalog of catalogs) {
    try {
      return await catalog(filters, page)
    } catch {
      /* Try the next authorized catalog. */
    }
  }
  if (catalogs.length)
    return { ...empty, status: 'error', note: 'Tamil audio verification is unavailable.' }
  return {
    ...empty,
    status: 'unverified',
    note: 'No verified Tamil-dubbed titles are available yet. Our playback providers do not currently supply a verified audio catalog.',
  }
}
