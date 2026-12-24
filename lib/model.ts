import { movieGenres } from './movie-sections'
export const labels = {
  movies: 'Movies & TV',
  anime: 'Anime',
  videos: 'Videos',
}
export type Kind = keyof typeof labels
export const kinds = Object.keys(labels) as Kind[]
export const providers: Record<Kind, string> = {
  movies: 'TMDB',
  anime: 'AniList',
  videos: 'YouTube',
}
export const regions = {
  IN: 'India',
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  SG: 'Singapore',
  LK: 'Sri Lanka',
  JP: 'Japan',
  DE: 'Germany',
  FR: 'France',
}
export type Filters = { q: string; region: string; lang: string; genre: string; year: string }
export const defaults: Filters = { q: '', region: 'IN', lang: '', genre: '', year: '' }
export function filters(p: URLSearchParams): Filters {
  const region = p.get('region') || '',
    lang = p.get('lang') || '',
    genre = p.get('genre') || '',
    year = p.get('year') || ''
  return {
    q: (p.get('q') || '').trim().slice(0, 120),
    region: Object.hasOwn(regions, region) ? region : 'IN',
    genre: Object.hasOwn(movieGenres, genre) ? genre : '',
    year:
      /^\d{4}$/.test(year) &&
      Number(year) >= 1874 &&
      Number(year) <= new Date().getUTCFullYear() + 5
        ? year
        : '',
    lang: ['ta', 'en', 'hi', 'te', 'ml', 'kn', 'ja', 'ko'].includes(lang) ? lang : '',
  }
}
export type Item = {
  kind: Kind
  id: string
  title: string
  sub: string
  image?: string
  lang?: string
  audioLabels?: string[]
  audioCodes?: string[]
  audioChecked?: number
  aliases?: string
  rating?: string
  type?: 'movie' | 'tv'
  year?: string
  genreIds?: number[]
  backdrop?: string
  overview?: string
  trailer?: string
  access?: 'Free' | 'Subscription' | 'Preview only'
  url?: string
  embed?: string
  links?: { name: string; url: string }[]
  sample?: boolean
}
export type Data = {
  items: Item[]
  note?: string
  demo?: boolean
  hasNext?: boolean
  nextCursor?: string
  prevCursor?: string
}
export const uid = (x: Item) => [x.kind, x.type, x.id].join('-')
export function matches(x: Item, f: Filters) {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}\p{M}]/gu, '')
  return (
    (!f.lang || !x.lang || x.lang === f.lang) &&
    (!f.year || x.kind !== 'movies' || x.year === f.year) &&
    (!f.genre || x.kind !== 'movies' || !!x.genreIds?.includes(Number(f.genre))) &&
    clean([x.title, x.sub, x.aliases].join(' ')).includes(clean(f.q))
  )
}
export function samples(items: Item[], f: Filters, note: string): Data {
  return {
    items: items.filter((x) => matches(x, f)).map((x) => ({ ...x, sample: true })),
    note,
    demo: true,
  }
}
