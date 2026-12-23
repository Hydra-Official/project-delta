import { adapter } from './optional'

export const reanime = adapter({
  name: 'ReAnime',
  purpose: 'Anime filters and catalog counts',
  kind: 'anime',
  enabled: process.env.REANIME_ENABLED === 'true',
})
