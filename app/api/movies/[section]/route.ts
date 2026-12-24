import { labelMovies } from '../../../../lib/providers/editions'
import { filters } from '../../../../lib/model'
import { sectionId, pageNumber } from '../../../../lib/movie-sections'
import { discoverMovies } from '../../../../lib/providers/tmdb'
export async function GET(request: Request, { params }: { params: Promise<{ section: string }> }) {
  const section = sectionId((await params).section)
  if (!section) return Response.json({ error: 'Unknown movie section' }, { status: 404 })
  const query = new URL(request.url).searchParams
  const data = await discoverMovies(section, filters(query), pageNumber(query.get('page')))
  return Response.json(section === 'tamil-dubbed' ? data : await labelMovies(data))
}
