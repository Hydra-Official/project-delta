import { Data, Filters, Item, samples } from '../model'
import { link, request } from './http'
import titles from './anime-demo.json'
type Anime = {
  id: number
  title: { english: string | null; romaji: string; native: string }
  coverImage: { large: string }
  siteUrl: string
  seasonYear: number | null
  episodes: number | null
  externalLinks: { site: string; url: string; type: string; language: string | null }[]
}
function adapt(x: Anime): Item {
  const links = x.externalLinks
    .filter((l) => l.type === 'STREAMING' && link(l.url))
    .map((l) => ({ name: l.site, url: link(l.url)! }))
  return {
    kind: 'anime',
    id: String(x.id),
    title: x.title.english || x.title.romaji,
    aliases: x.title.romaji + ' ' + x.title.native,
    sub: [x.seasonYear, x.episodes ? x.episodes + ' episodes' : 'Series']
      .filter(Boolean)
      .join(' • '),
    image: x.coverImage.large,
    url: link(x.siteUrl),
    links,
  }
}
const query =
  'query($search:String,$sort:[MediaSort],$page:Int){Page(page:$page,perPage:12){pageInfo{hasNextPage} media(type:ANIME,isAdult:false,search:$search,sort:$sort){id title{english romaji native} coverImage{large} siteUrl seasonYear episodes externalLinks{site url type language}}}}'
export async function anilist(f: Filters, page = 1): Promise<Data> {
  if (process.env.DEMO_MODE === 'true')
    return samples(titles.map(adapt), f, 'AniList demo catalog.')
  try {
    const variables = f.q ? { search: f.q, sort: ['SEARCH_MATCH'] } : { sort: ['TRENDING_DESC'] }
    const data = await request('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables: { ...variables, page } }),
    })
    return {
      items: data.data.Page.media.map(adapt),
      hasNext: data.data.Page.pageInfo?.hasNextPage === true,
      note: f.lang
        ? 'AniList does not verify audio language. Check the viewing service.'
        : undefined,
    }
  } catch {
    return samples(titles.map(adapt), f, 'AniList unavailable. Showing sample anime.')
  }
}
