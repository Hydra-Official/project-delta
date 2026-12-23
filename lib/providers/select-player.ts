import { vidSrc } from './vidsrc'
import { vidBolt } from './vidbolt'
import { vidBoltPlayback, vidSrcPlayback } from './playback'

export type Source = { name: string; url: string; maxQuality?: string }

async function probe(source: Source) {
  const response = await fetch(source.url, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(4500),
  })
  // A cross-origin iframe cannot report HTTP errors back to the page.
  // Check the embed document here without forwarding HTML, cookies or keys.
  const valid =
    response.ok &&
    response.headers.get('content-type')?.includes('text/html') &&
    !/^(deny|sameorigin)$/i.test(response.headers.get('x-frame-options') || '')
  await response.body?.cancel()
  if (!valid) throw new Error('Player unavailable')
  return source
}

export async function selectPlayer(
  path: string,
  skip: string[],
  sub: string,
): Promise<Source | undefined> {
  const candidates: Array<() => Promise<Source>> = []
  if (!skip.includes('VidSrc') && process.env.VIDSRC_BASE_URL !== 'off') {
    candidates.push(async () => {
      const { src, maxQuality } = await vidSrc(path)
      const url = vidSrcPlayback(src, sub)
      if (!url) throw new Error('Source unavailable')
      return { name: 'VidSrc', url, maxQuality }
    })
  }
  const bolt = vidBoltPlayback(vidBolt(path))
  if (bolt && !skip.includes('VidBolt'))
    candidates.push(async () => ({ name: 'VidBolt', url: bolt }))
  if (process.env.DEMO_MODE === 'true') return candidates[0]?.()
  try {
    return await Promise.any(candidates.map(async (candidate) => probe(await candidate())))
  } catch {
    return undefined
  }
}
