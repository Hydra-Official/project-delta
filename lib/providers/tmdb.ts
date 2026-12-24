import { dubbedIds, labelMovies } from './editions'
import { films } from '../films'
import { Data, Filters, Item, samples } from '../model'
import { movieSections, MoviePage, SectionId } from '../movie-sections'
import { verifiedTamilCatalog } from './audio-catalog'
import { request } from './http'
const { TMDB_READ_TOKEN: token, TMDB_API_KEY: key } = process.env
const configured = !!(token || key) && process.env.DEMO_MODE !== 'true'
function tmdb(path: string, args: Record<string, string> = {}) {
  const params = new URLSearchParams(args)
  if (!token && key) params.set('api_key', key)
  return request('https://api.themoviedb.org/3/' + path + '?' + params, {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
  })
}
type Entry = {
  id: number
  title?: string
  name?: string
  original_language: string
  release_date?: string
  first_air_date?: string
  overview: string
  poster_path: string
  backdrop_path: string
  vote_average: number
  genre_ids?: number[]
  genres?: { id: number; name: string }[]
  runtime?: number
  videos?: { results: { site: string; key: string; type: string }[] }
}
function map(x: Entry, type: 'movie' | 'tv'): Item {
  const genre = x.genres
    ?.slice(0, 2)
    .map((g) => g.name)
    .join(', ')
  const sub = [
    type === 'tv'
      ? 'TV'
      : x.runtime
        ? Math.floor(x.runtime / 60) + 'h ' + (x.runtime % 60) + 'm'
        : 'Movie',
    genre || x.original_language?.toUpperCase(),
  ]
    .filter(Boolean)
    .join(' • ')
  return {
    id: String(x.id),
    kind: 'movies',
    title: x.title || x.name || 'Untitled',
    type,
    year: (x.release_date || x.first_air_date)?.slice(0, 4),
    overview: x.overview,
    sub,
    lang: x.original_language,
    genreIds: x.genre_ids || x.genres?.map((g) => g.id),
    rating: x.vote_average ? x.vote_average.toFixed(1) : undefined,
    image: x.poster_path ? 'https://image.tmdb.org/t/p/w500' + x.poster_path : undefined,
    backdrop: x.backdrop_path ? 'https://image.tmdb.org/t/p/w1280' + x.backdrop_path : undefined,
    trailer: x.videos?.results.find((v) => v.site === 'YouTube' && v.type === 'Trailer')?.key,
  }
}
export async function movies(f: Filters, page = 1): Promise<Data> {
  if (!configured)
    return samples(
      films,
      f,
      'TMDB demo catalog. Configure a read token for live movie and TV search.',
    )
  let hasNext = false
  const groups = await Promise.allSettled(
    (['movie', 'tv'] as const).map(async (type) => {
      const params: Record<string, string> = {
        language: 'en-' + f.region,
        include_adult: 'false',
        page: String(page),
      }
      if (type === 'movie') params.region = f.region
      if (f.q) params.query = f.q
      else {
        params.watch_region = f.region
        params.with_watch_monetization_types = 'flatrate|free|ads|rent|buy'
        if (f.lang) params.with_original_language = f.lang
      }
      const data = await tmdb((f.q ? 'search/' : 'discover/') + type, params)
      if (data.total_pages > page && page < 500) hasNext = true
      return (data.results as Entry[])
        .filter(
          (x) =>
            (!f.lang || x.original_language === f.lang) &&
            (!f.year || (x.release_date || x.first_air_date)?.startsWith(f.year)) &&
            (!f.genre || !!x.genre_ids?.includes(Number(f.genre))),
        )
        .map((x) => map(x, type))
    }),
  )
  if (groups.every((g) => g.status === 'rejected'))
    return samples(films, f, 'TMDB unavailable. Showing sample titles.')
  const [m, t] = groups.map((g) => (g.status === 'fulfilled' ? g.value : []))
  const items = Array.from({ length: 20 }, (_, i) => [m[i * 2], m[i * 2 + 1], t[i]])
    .flat()
    .filter(Boolean)
  return {
    items,
    hasNext,
    note: groups.some((g) => g.status === 'rejected')
      ? 'Some TMDB results are unavailable.'
      : undefined,
  }
}
export async function detail(type: string, id: string) {
  if (configured) {
    try {
      const data = await tmdb(type + '/' + id, { append_to_response: 'videos' })
      return { item: map(data, type === 'tv' ? 'tv' : 'movie'), demo: false }
    } catch {
      /* use a bundled entry when available */
    }
  }
  return {
    item: films.find((x) => x.type === type && x.id === id),
    demo: true,
  }
}

export function discoverParameters(section: SectionId, f: Filters, page: number, now = new Date()) {
  const definition = movieSections.find((s) => s.id === section)!
  const day = (offset: number) =>
    new Date(now.getTime() + offset * 86400000).toISOString().slice(0, 10)
  const args: Record<string, string> = {
    language: 'en-US',
    include_adult: 'false',
    include_video: 'false',
    region: f.region,
    page: String(page),
    sort_by: 'popularity.desc',
  }
  const genres = [
    ...new Set(['genre' in definition ? definition.genre : '', f.genre].filter(Boolean)),
  ]
  if (genres.length) args.with_genres = genres.join(',')
  if (f.lang || section === 'tamil') args.with_original_language = f.lang || 'ta'
  if (f.year) args.primary_release_year = f.year
  if (section === 'latest') {
    args['release_date.gte'] = day(-90)
    args['release_date.lte'] = day(0)
    args['primary_release_date.lte'] = day(0)
    args.with_release_type = '2|3|4|5|6'
    args.sort_by = 'primary_release_date.desc'
  } else if (section === 'upcoming') {
    args['release_date.gte'] = day(1)
    args['release_date.lte'] = day(180)
    args.with_release_type = '2|3|4|5|6'
    args.sort_by = 'primary_release_date.asc'
  } else {
    args['primary_release_date.lte'] = day(0)
    args['release_date.lte'] = day(0)
    args.with_release_type = '2|3|4|5|6'
  }
  return args
}
export async function discoverMovies(section: SectionId, f: Filters, page = 1): Promise<MoviePage> {
  if (section === 'tamil-dubbed') {
    const result = await verifiedTamilCatalog(f, page)
    if (!configured || result.status !== 'unverified') return result
    const titles = await Promise.all(dubbedIds().map((id) => detail('movie', id)))
    const { items } = await labelMovies({
      items: titles.flatMap((t) => (t.item && !t.demo ? [t.item] : [])),
    })
    const confirmed = items.filter((x) => x.audioCodes?.includes('ta'))
    if (!confirmed.length) return result
    const filtered = confirmed.filter(
      (x) =>
        (!f.lang || f.lang === 'ta') &&
        (!f.year || f.year === x.year) &&
        (!f.genre || x.genreIds?.includes(Number(f.genre))),
    )
    return {
      items: filtered.slice((page - 1) * 20, page * 20),
      page,
      totalPages: Math.ceil(filtered.length / 20),
      totalResults: filtered.length,
      status: 'ok',
    }
  }
  const empty = { items: [], page, totalPages: 0, totalResults: 0 }
  if (!configured)
    return {
      ...empty,
      status: 'unconfigured',
      note: 'Live movie discovery needs a TMDB credential and DEMO_MODE=false. No sample movies are shown in these catalogs.',
    }
  if (section === 'tamil' && f.lang && f.lang !== 'ta')
    return {
      ...empty,
      status: 'ok',
      note: 'This collection contains Tamil originals. Select Tamil or All languages to browse this section.',
    }
  try {
    const data = await tmdb('discover/movie', discoverParameters(section, f, page))
    const items: Item[] = (data.results as Entry[]).map((x) => map(x, 'movie'))
    return {
      items,
      page: data.page,
      totalPages: Math.min(data.total_pages, 500),
      totalResults: data.total_results,
      status: 'ok',
    }
  } catch {
    return {
      ...empty,
      status: 'error',
      note: 'TMDB is unavailable for this section. Please try again.',
    }
  }
}

export async function checkTmdb() {
  const result = await tmdb('configuration')
  return (
    typeof result.images?.secure_base_url === 'string' && Array.isArray(result.images.poster_sizes)
  )
}
