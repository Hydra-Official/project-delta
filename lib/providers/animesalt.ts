import { adapter } from './optional'

export const animesalt = adapter({
  name: 'AnimeSalt',
  purpose: 'Anime discovery and viewing options',
  kind: 'anime',
  enabled: process.env.ANIMESALT_ENABLED === 'true',
})
