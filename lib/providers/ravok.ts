import { adapter } from './optional'

export const ravok = adapter({
  name: 'Ravok',
  purpose: 'Title and episode audio verification',
  audioCatalog: true,
  enabled: process.env.RAVOK_ENABLED === 'true',
})
