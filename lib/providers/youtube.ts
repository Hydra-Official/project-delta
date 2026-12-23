import { Data, Filters, Item, samples } from '../model'
import { request } from './http'
import { youtubeEmbed } from './links'
function video(
  id: string,
  title: string,
  sub: string,
  lang?: string,
  aliases?: string,
  image = '/art/' + id + '.jpg',
): Item {
  return {
    kind: 'videos',
    id,
    title,
    sub,
    lang,
    aliases,
    image,
    embed: youtubeEmbed(id),
    url: 'https://www.youtube.com/watch?v=' + id,
  }
}
const demo = [
  video('Way9Dexny3w', 'Dune: Part Two • Official trailer', 'Warner Bros. Pictures', 'en'),
  video('aqz-KE-bpKQ', 'Big Buck Bunny', 'Blender Foundation'),
  video('FZYhL_bVQUQ', 'Leo • Official trailer', 'Sun TV', 'ta', 'லியோ Tamil'),
  video('zSWdZVtXT7E', 'Interstellar • Official trailer', 'Warner Bros. Pictures', 'en'),
]
export async function youtube(f: Filters, cursor = ''): Promise<Data> {
  const key = process.env.YOUTUBE_API_KEY
  if (!key || process.env.DEMO_MODE === 'true')
    return samples(demo, f, 'YouTube demo catalog. Configure an API key for live discovery.')
  try {
    const params = new URLSearchParams({
      key,
      ...(cursor ? { pageToken: cursor } : {}),
      part: 'snippet',
      type: 'video',
      regionCode: f.region,
      maxResults: '12',
      videoEmbeddable: 'true',
      videoSyndicated: 'true',
      q: f.q || 'official trailers',
      ...(f.lang ? { relevanceLanguage: f.lang } : {}),
    })
    const result = await request('https://www.googleapis.com/youtube/v3/search?' + params)
    return {
      hasNext: !!result.nextPageToken,
      nextCursor: result.nextPageToken,
      prevCursor: result.prevPageToken,
      items: result.items.map(
        (v: {
          id: { videoId: string }
          snippet: { title: string; channelTitle: string; thumbnails: { high: { url: string } } }
        }) =>
          video(
            v.id.videoId,
            v.snippet.title
              .replaceAll('&amp;', '&')
              .replaceAll('&#39;', "'")
              .replaceAll('&quot;', '"'),
            v.snippet.channelTitle,
            undefined,
            undefined,
            v.snippet.thumbnails.high.url,
          ),
      ),
    }
  } catch {
    return samples(demo, f, 'YouTube unavailable. Showing sample videos.')
  }
}
