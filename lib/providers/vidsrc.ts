const base = (process.env.VIDSRC_BASE_URL || 'https://vidsrc.io').replace(/\/$/, '')
export async function vidSrc(path: string) {
  if (base === 'off') return {}
  const src = base + '/embed/' + path
  if (process.env.DEMO_MODE === 'true') return { src }
  try {
    const response = await fetch(base + '/info/' + path + '.json', {
      signal: AbortSignal.timeout(2800),
      next: { revalidate: 900 },
    })
    if (response.status === 403 || response.status === 401) return {}
    if (response.status === 404 && response.headers.get('content-type')?.includes('json'))
      return { missing: true }
    if (response.ok) {
      const info = await response.json()
      if (info.status_code === 200) {
        const [type, id, season, episode] = path.split('/')
        const matches =
          String(info.tmdb_id) === id &&
          (type === 'movie'
            ? info.type === 'movie'
            : info.type === 'episode' &&
              String(info.season) === season &&
              String(info.episode) === episode)
        const maxQuality =
          matches && typeof info.quality === 'string' && /^\d{3,4}p$/i.test(info.quality)
            ? info.quality.toLowerCase()
            : undefined
        return { src, verified: true, maxQuality }
      }
    }
  } catch {
    /* A custom domain may only implement embeds. */
  }
  return { src }
}
