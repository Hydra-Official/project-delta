export async function request(url: string, init: RequestInit = {}, seconds = 600) {
  const r = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(6500),
    ...(seconds ? { next: { revalidate: seconds } } : { cache: 'no-store' }),
  })
  if (!r.ok) throw new Error(String(r.status))
  return r.json()
}
export function link(url?: string) {
  if (url && /^https?:\/\//i.test(url)) return url.replace(/^http:/i, 'https:')
}
