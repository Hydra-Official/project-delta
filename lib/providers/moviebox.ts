import { adapter } from './optional'

export const moviebox = adapter({
  name: 'MovieBox',
  purpose: 'Movie and TV search, dubs and playback',
  kind: 'movies',
  playback: true,
  audioCatalog: true,
  enabled: process.env.MOVIEBOX_ENABLED === 'true',
})
