import { filters } from '../../../../lib/model'
import { sectionId, pageNumber } from '../../../../lib/movie-sections'
import { discoverMovies } from '../../../../lib/providers/tmdb'
export async function GET(request: Request, { params }: { params: Promise<{ section: string }> }) {
  const section = sectionId((await params).section)
  if (!section) return Response.json({ error: 'Unknown movie section' }, { status: 404 })
  const query = new URL(request.url).searchParams
  return Response.json(await discoverMovies(section, filters(query), pageNumber(query.get('page'))))
}
