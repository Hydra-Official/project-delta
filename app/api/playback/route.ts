import { selectPlayer } from '../../../lib/providers/select-player'

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams
  const path = query.get('path') || ''
  if (!/^(movie\/\d{1,10}|tv\/\d{1,10}\/[1-9]\d{0,3}\/[1-9]\d{0,3})$/.test(path))
    return new Response(null, { status: 400 })
  const sub = query.get('sub') || ''
  const source = await selectPlayer(
    path,
    query.getAll('skip'),
    ['ta', 'en'].includes(sub) ? sub : '',
  )
  return Response.json(source ?? null, { headers: { 'Cache-Control': 'no-store' } })
}
