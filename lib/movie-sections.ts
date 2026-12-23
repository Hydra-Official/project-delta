import type { Item } from './model'
export const movieGenres: Record<string, string> = {
  '28': 'Action',
  '12': 'Adventure',
  '16': 'Animation',
  '35': 'Comedy',
  '80': 'Crime',
  '99': 'Documentary',
  '18': 'Drama',
  '10751': 'Family',
  '14': 'Fantasy',
  '36': 'History',
  '27': 'Horror',
  '10402': 'Music',
  '9648': 'Mystery',
  '10749': 'Romance',
  '878': 'Science Fiction',
  '10770': 'TV Movie',
  '53': 'Thriller',
  '10752': 'War',
  '37': 'Western',
}
export const movieSections = [
  { id: 'trending', title: 'Trending', description: 'Popular movies on TMDB' },
  { id: 'tamil', title: 'Tamil Original', description: 'Movies originally released in Tamil' },
  { id: 'latest', title: 'Latest Releases', description: 'Released in the last 90 days' },
  {
    id: 'tamil-dubbed',
    title: 'Tamil Dubbed',
    description: 'Tamil audio confirmed by a playback provider',
  },
  { id: 'comedy', title: 'Comedy', genre: '35' },
  { id: 'thriller', title: 'Thriller', genre: '53' },
  { id: 'action', title: 'Action', genre: '28' },
  { id: 'horror', title: 'Horror', genre: '27' },
  { id: 'romance', title: 'Romance', genre: '10749' },
  { id: 'science-fiction', title: 'Science Fiction', genre: '878' },
  { id: 'crime', title: 'Crime', genre: '80' },
  { id: 'adventure', title: 'Adventure', genre: '12' },
  { id: 'animation', title: 'Animation', genre: '16' },
  { id: 'family', title: 'Family', genre: '10751' },
  { id: 'documentary', title: 'Documentary', genre: '99' },
  { id: 'upcoming', title: 'Upcoming', description: 'Coming to cinemas and streaming' },
] as const
export type SectionId = (typeof movieSections)[number]['id']
export function sectionId(value: string | null): SectionId | '' {
  return movieSections.some((s) => s.id === value) ? (value as SectionId) : ''
}
export function pageNumber(value: string | null) {
  return value && /^\d+$/.test(value) ? Math.min(500, Math.max(1, Number(value))) : 1
}
export type MoviePage = {
  items: Item[]
  page: number
  totalPages: number
  totalResults: number
  status: 'ok' | 'error' | 'unconfigured' | 'unverified'
  note?: string
}
