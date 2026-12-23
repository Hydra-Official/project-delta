import { animesalt } from './animesalt'
import { castle } from './castle'
import { moviebox } from './moviebox'
import { ravok } from './ravok'
import { reanime } from './reanime'
import { uid, type Data, type Filters, type Kind } from '../model'

export const extensions = [moviebox, castle, animesalt, reanime, ravok]

export async function playbackSources(path: string, region: string) {
  const results = await Promise.allSettled(extensions.map((p) => p.resolve(path, region)))
  return results.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []))
}

export async function catalog(
  kind: Kind,
  filters: Filters,
  page: number,
  primary: () => Promise<Data>,
  providers = extensions,
): Promise<Data> {
  const extra = providers.filter((p) => p.kind === kind && p.search && filters.q)
  if (!extra.length) return primary()
  const results = await Promise.allSettled([
    primary(),
    ...extra.map((p) => p.search!(filters, page)),
  ])
  const sources = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  const seen = new Set<string>()
  const items = sources
    .flatMap((s) => s.items)
    .filter((x) => {
      if (x.kind !== kind || seen.has(uid(x))) return false
      seen.add(uid(x))
      return true
    })
  const notes = sources.map((s) => s.note).filter(Boolean)
  if (results.some((r) => r.status === 'rejected'))
    notes.push('Some search providers are unavailable.')
  return {
    items,
    note: notes.join(' ') || undefined,
    demo: sources.some((s) => s.demo),
    hasNext: sources.some((s) => s.hasNext),
  }
}
