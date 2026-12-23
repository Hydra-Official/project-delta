import type { Data, Filters, Kind } from '../model'
import type { MoviePage } from '../movie-sections'

// Internal interfaces, never assumptions about a vendor's wire format.
// Only reviewed, authenticated clients with validated responses belong here.
export type Binding = {
  check: () => Promise<boolean>
  search?: (filters: Filters, page: number) => Promise<Data>
  playback?: (path: string, region: string) => Promise<{ path: string; url: string } | undefined>
  embedOrigins?: readonly string[]
  dubbed?: (
    filters: Filters,
    page: number,
  ) => Promise<
    MoviePage & {
      confirmations: { movieId: string; region: string; language: string; dubbed: boolean }[]
    }
  >
}
type Definition = {
  name: string
  purpose: string
  kind?: Kind
  enabled: boolean
  playback?: boolean
  audioCatalog?: boolean
}
export function adapter(definition: Definition, reviewed?: Binding) {
  const active = definition.enabled && process.env.DEMO_MODE !== 'true' ? reviewed : undefined
  async function authorize() {
    if (!active || !(await active.check())) throw Error('Provider unavailable')
  }
  const search = definition.kind && active?.search
  const dubbed = definition.audioCatalog && active?.dubbed
  return {
    ...definition,
    check: active?.check,
    search: search
      ? async (filters: Filters, page: number) => {
          await authorize()
          return search(filters, page)
        }
      : undefined,
    dubbed: dubbed
      ? async (filters: Filters, page: number): Promise<MoviePage> => {
          await authorize()
          const { confirmations, ...data } = await dubbed(filters, page)
          const verified = new Set(
            confirmations
              .filter(
                (c) =>
                  c.dubbed === true &&
                  c.region === filters.region &&
                  /^(ta|tam|ta-in)$/i.test(c.language),
              )
              .map((c) => c.movieId),
          )
          if (
            data.page !== page ||
            data.items.some((item) => item.type !== 'movie' || !verified.has(item.id))
          )
            throw Error('Unverified audio')
          return data
        }
      : undefined,
    async resolve(path: string, region: string) {
      if (!definition.playback || !active?.playback) return
      await authorize()
      const source = await active.playback(path, region)
      if (!source || source.path !== path) return
      const url = new URL(source.url)
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        !active.embedOrigins?.includes(url.origin)
      )
        return
      return { name: definition.name, url: url.href }
    },
  }
}
