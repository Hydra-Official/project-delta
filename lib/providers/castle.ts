import { adapter } from './optional'

export const castle = adapter({
  name: 'Castle',
  purpose: 'Movie and TV catalog and playback',
  kind: 'movies',
  playback: true,
  enabled: process.env.CASTLE_ENABLED === 'true',
})
