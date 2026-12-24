import { request } from './http'

const access = new Map([
  ['sub', 'Subscription'],
  ['rent', 'Rent'],
  ['buy', 'Buy'],
  ['free', 'Free with ads'],
  ['tve', 'TV login'],
])
const key = process.env.WATCHMODE_API_KEY?.trim()
export const watchmodeEnabled =
  process.env.DEMO_MODE !== 'true' && process.env.WATCHMODE_ENABLED !== 'false'
function get(path: string) {
  return request(
    'https://api.watchmode.com/v1/' + path,
    { headers: { 'X-API-Key': key! }, redirect: 'error' },
    3600,
  )
}
export const checkWatchmode = key
  ? async () => {
      const data = await get('status/')
      return Number.isFinite(data?.quotaUsed)
    }
  : undefined

type Offer = { name: string; url: string; access: string }
export function watchmodeOffers(rows: unknown, region: string): Offer[] {
  if (!Array.isArray(rows)) throw Error('Invalid Watchmode response')
  const offers = new Map<string, Offer>()
  for (const row of rows) {
    if (
      row?.region !== region ||
      typeof row.name !== 'string' ||
      !row.name.trim() ||
      typeof row.web_url !== 'string'
    )
      continue
    const label = access.get(row.type)
    if (!label || !URL.canParse(row.web_url)) continue
    const url = new URL(row.web_url)
    if (url.protocol !== 'https:' || url.username || url.password) continue
    offers.set(label + url.href, { name: row.name, url: url.href, access: label })
  }
  return [...offers.values()]
}

export async function watchmode(type: string, id: string, region: string) {
  if (!watchmodeEnabled || !key) return
  try {
    const offers = watchmodeOffers(
      await get('title/' + type + '-' + id + '/sources/?regions=' + region),
      region,
    )
    return { offers, note: offers.length ? '' : 'No streaming links listed for this region.' }
  } catch {
    return { offers: [], note: 'Watchmode links are unavailable for this region.' }
  }
}
