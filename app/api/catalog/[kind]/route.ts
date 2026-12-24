import { labelMovies } from '../../../../lib/providers/editions'
import { filters, Kind, kinds } from '../../../../lib/model'
import { movies } from '../../../../lib/providers/tmdb'
import { anilist } from '../../../../lib/providers/anilist'
import { youtube } from '../../../../lib/providers/youtube'
import { catalog } from '../../../../lib/providers/registry'
import { pageNumber } from '../../../../lib/movie-sections'
export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  if (!kinds.includes(kind as Kind)) return new Response(null, { status: 404 })
  const paramsIn = new URL(req.url).searchParams
  const f = filters(paramsIn),
    page = pageNumber(paramsIn.get('page'))
  const cursor = (paramsIn.get('cursor') || '').slice(0, 512)
  const primary = async () => {
    const result = await (kind === 'videos'
      ? youtube(f, cursor)
      : kind === 'anime'
        ? anilist(f, page)
        : movies(f, page))
    if (!result.demo) return result
    const size = kind === 'videos' ? 3 : 6
    return {
      ...result,
      items: result.items.slice((page - 1) * size, page * size),
      hasNext: result.items.length > page * size,
    }
  }
  const data = await catalog(kind as Kind, f, page, primary)
  return Response.json(kind === 'movies' ? await labelMovies(data) : data)
}
