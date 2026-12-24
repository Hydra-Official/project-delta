import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, filters } from '../lib/model'
const realFetch = globalThis.fetch
test.afterEach(() => {
  globalThis.fetch = realFetch
})
process.env.DEMO_MODE = 'false'
process.env.TMDB_READ_TOKEN = 'test-token'
process.env.YOUTUBE_API_KEY = 'test-key'
process.env.VIDSRC_BASE_URL = 'https://player.example'
test('input validation and script-preserving search', () => {
  assert.deepEqual(filters(new URLSearchParams({ q: '  லியோ ', region: 'XX', lang: 'ta' })), {
    q: 'லியோ',
    region: 'IN',
    lang: 'ta',
    genre: '',
    year: '',
  })
})
test('TMDB movie results survive TV failure and retain trailers', async () => {
  const { movies, detail } = await import('../lib/providers/tmdb')
  const leo = {
    id: 949229,
    title: 'Leo',
    original_language: 'ta',
    release_date: '2023-10-19',
    vote_average: 7.2,
  }
  globalThis.fetch = async (url, init) => {
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer test-token')
    const u = new URL(String(url))
    if (u.pathname.endsWith('search/tv')) return new Response(null, { status: 503 })
    if (u.pathname.endsWith('search/movie')) {
      assert.equal(u.searchParams.get('query'), 'லியோ')
      return Response.json({ results: [leo, { ...leo, original_language: 'en' }] })
    }
    assert.equal(u.searchParams.get('append_to_response'), 'videos')
    return Response.json({
      ...leo,
      videos: { results: [{ type: 'Trailer', site: 'YouTube', key: 'example' }] },
    })
  }
  const data = await movies({ ...defaults, q: 'லியோ', lang: 'ta' })
  assert.equal(data.items.length, 1)
  assert.ok(!data.demo && data.note)
  const item = await detail('movie', '949229')
  assert.equal(item.item?.trailer, 'example')
})
test('YouTube embed filters', async () => {
  const { youtube } = await import('../lib/providers/youtube')
  globalThis.fetch = async (url, init) => {
    const u = new URL(String(url))
    assert.equal(u.searchParams.get('videoEmbeddable'), 'true')
    assert.equal(u.searchParams.get('relevanceLanguage'), 'ta')
    return Response.json({
      items: [
        {
          id: { videoId: '123' },
          snippet: {
            title: 'Sample',
            channelTitle: 'Test',
            thumbnails: { high: { url: 'https://example.org/1.jpg' } },
          },
        },
      ],
    })
  }
  const videos = await youtube({ ...defaults, lang: 'ta' })
  assert.match(videos.items[0].embed!, /embed\/123/)
  assert.doesNotMatch(JSON.stringify(videos), /test-key|test-secret|sample-only/)
})
test('outage yields labeled samples and confirmed missing sources stay unavailable', async () => {
  globalThis.fetch = async () => Response.json({}, { status: 404 })
  const { movies } = await import('../lib/providers/tmdb')
  const { vidSrc } = await import('../lib/providers/vidsrc')
  const data = await movies({ ...defaults, q: 'Vikram' })
  assert.ok(data.demo && data.items[0].sample)
  assert.deepEqual(await vidSrc('movie/9'), { missing: true })
})
test('every collection uses Discover with safe pagination and combined filters', async () => {
  const { discoverMovies, discoverParameters } = await import('../lib/providers/tmdb')
  const { movieSections, pageNumber } = await import('../lib/movie-sections')
  const f = { ...defaults, genre: '28', year: '2024', lang: 'ta', region: 'IN' }
  const calls: URL[] = []
  globalThis.fetch = async (input) => {
    const url = new URL(String(input))
    calls.push(url)
    return Response.json({
      page: 2,
      total_pages: 800,
      total_results: 16000,
      results: [
        {
          id: 5,
          title: 'From API',
          original_language: 'ta',
          genre_ids: [28, 35],
          release_date: '2024-03-01',
        },
      ],
    })
  }
  for (const definition of movieSections.filter((s) => s.id !== 'tamil-dubbed')) {
    const data = await discoverMovies(definition.id, f, 2)
    const query = calls.at(-1)!
    assert.equal(query.pathname, '/3/discover/movie')
    assert.equal(query.searchParams.get('region'), 'IN')
    assert.equal(query.searchParams.get('with_original_language'), 'ta')
    assert.equal(query.searchParams.get('primary_release_year'), '2024')
    assert.equal(query.searchParams.get('page'), '2')
    assert.equal(
      query.searchParams.get('with_genres'),
      [...new Set(['genre' in definition ? definition.genre : '', '28'].filter(Boolean))].join(','),
    )
    assert.equal(data.totalPages, 500)
    assert.equal(data.items[0].title, 'From API')
  }
  const now = new Date('2026-12-22T12:00:00Z')
  const latest = discoverParameters('latest', defaults, 1, now)
  assert.equal(latest['release_date.lte'], '2026-12-22')
  assert.equal(latest['release_date.gte'], '2026-09-23')
  assert.equal(latest.sort_by, 'primary_release_date.desc')
  const upcoming = discoverParameters('upcoming', defaults, 1, now)
  assert.equal(upcoming['release_date.gte'], '2026-12-23')
  assert.equal(upcoming.sort_by, 'primary_release_date.asc')
  assert.equal(pageNumber('999999'), 500)
  assert.equal(pageNumber('-2'), 1)
  const before = calls.length
  assert.equal((await discoverMovies('tamil', { ...f, lang: 'en' })).items.length, 0)
  assert.equal(calls.length, before)
})
test('discovery fails visibly without samples and never infers Tamil dubbing', async () => {
  const { discoverMovies } = await import('../lib/providers/tmdb')
  globalThis.fetch = async () => {
    throw Error('network')
  }
  const failed = await discoverMovies('action', defaults)
  assert.equal(failed.status, 'error')
  assert.deepEqual(failed.items, [])
  const dubbed = await discoverMovies('tamil-dubbed', { ...defaults, lang: 'ta' })
  assert.equal(dubbed.status, 'unverified')
  assert.equal(dubbed.items.length, 0)
})
test('optional services stay locked even when requested without reviewed clients', async () => {
  const { extensions, playbackSources } = await import('../lib/providers/registry')
  const { adapter } = await import('../lib/providers/optional')
  assert.equal(extensions.length, 5)
  let requests = 0
  globalThis.fetch = async () => {
    requests++
    throw Error()
  }
  for (const service of extensions) {
    const locked = adapter({ ...service, enabled: true })
    assert.ok(!locked.search && !locked.check && !locked.dubbed)
  }
  assert.deepEqual(await playbackSources('movie/949229', 'IN'), [])
  assert.equal(requests, 0)
})
test('provider search runs concurrently, retains results on denial and ignores duplicates', async () => {
  const { catalog } = await import('../lib/providers/registry')
  const { adapter } = await import('../lib/providers/optional')
  const { films } = await import('../lib/films')
  let primaryStarted = false
  let release!: () => void
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  const def = { name: 'Test', enabled: true, purpose: 'Test', kind: 'movies' as const }
  const search = adapter(def, {
    check: async () => true,
    search: async () => {
      assert.ok(primaryStarted)
      release()
      return { items: films.slice(0, 2) }
    },
  })
  let forbidden = false
  const denied = adapter(def, {
    check: async () => false,
    search: async () => {
      forbidden = true
      return { items: [] }
    },
  })
  const data = await catalog(
    'movies',
    { ...defaults, q: 'movie' },
    1,
    async () => {
      primaryStarted = true
      await wait
      return { items: [films[0]] }
    },
    [search, denied],
  )
  assert.equal(data.items.length, 2)
  assert.equal(forbidden, false)
  assert.match(data.note!, /unavailable/)
})
test('dubbed catalogs require title and region-specific confirmations', async () => {
  const { adapter } = await import('../lib/providers/optional')
  const { films } = await import('../lib/films')
  const proof = { movieId: films[0].id, language: 'ta', region: 'SG', dubbed: true }
  const source = adapter(
    { enabled: true, audioCatalog: true, name: 'Test', purpose: 'Test' },
    {
      check: async () => true,
      dubbed: async () => ({
        items: [films[0]],
        totalPages: 1,
        totalResults: 1,
        page: 1,
        status: 'ok',
        confirmations: [proof],
      }),
    },
  )
  await assert.rejects(source.dubbed!(defaults, 1))
  proof.region = 'IN'
  assert.equal((await source.dubbed!(defaults, 1)).items.length, 1)
})
test('explicit access denial never produces an alternate VidSrc embed', async () => {
  const { vidSrc } = await import('../lib/providers/vidsrc')
  globalThis.fetch = async () => new Response(null, { status: 403 })
  assert.deepEqual(await vidSrc('movie/949229'), {})
})
test('settings use checked responses and do not return credentials', async () => {
  const { providerStatus } = await import('../lib/providers/status')
  globalThis.fetch = async (input) => {
    const host = new URL(String(input)).hostname
    if (host === 'api.themoviedb.org')
      return Response.json({
        images: { secure_base_url: 'https://image.tmdb.org/', poster_sizes: ['w500'] },
      })
    return new Response(null, { status: 403 })
  }
  const status = await providerStatus()
  assert.equal(status.find((p) => p.name === 'TMDB')?.state, 'Connected')
  assert.equal(status.find((p) => p.name === 'VidBolt')?.state, 'Unavailable')
  assert.equal(status.find((p) => p.name === 'AniList')?.state, 'Unavailable')
  assert.doesNotMatch(JSON.stringify(status), /test-token|test-key/)
})
test('player selection skips unavailable embeds and chooses the first successful response', async () => {
  const { selectPlayer } = await import('../lib/providers/select-player')
  const html = () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })
  let failBolt = false,
    failSrc = false
  globalThis.fetch = async (input) => {
    const url = new URL(String(input))
    if (url.pathname.includes('/info/')) return Response.json({ status_code: 200 })
    if (url.hostname === 'player.example') {
      await new Promise((resolve) => setTimeout(resolve, 25))
      return failSrc ? new Response(null, { status: 503 }) : html()
    }
    return failBolt ? new Response(null, { status: 403 }) : html()
  }
  const path = 'tv/66732/2/3'
  assert.equal((await selectPlayer(path, [], 'ta'))?.name, 'VidBolt')
  failBolt = true
  const fallback = await selectPlayer(path, [], 'ta')
  assert.equal(fallback?.name, 'VidSrc')
  assert.match(fallback!.url, /tv\/66732\/2\/3\?autoplay=1&ds_lang=ta/)
  failSrc = true
  assert.equal(await selectPlayer(path, [], ''), undefined)
})
test('VidSrc quality is scoped to the exact movie or episode', async () => {
  const { vidSrc } = await import('../lib/providers/vidsrc')
  const info = {
    status_code: 200,
    type: 'episode',
    tmdb_id: '66732',
    season: 2,
    episode: 3,
    quality: '1080p',
  }
  globalThis.fetch = async () => Response.json(info)
  assert.equal((await vidSrc('tv/66732/2/3')).maxQuality, '1080p')
  assert.equal((await vidSrc('tv/66732/2/4')).maxQuality, undefined)
  assert.equal((await vidSrc('movie/66732')).maxQuality, undefined)
  info.type = 'movie'
  info.quality = '720p'
  assert.equal((await vidSrc('movie/66732')).maxQuality, '720p')
  info.quality = 'unknown'
  assert.equal((await vidSrc('movie/66732')).maxQuality, undefined)
})
test('only exact publisher editions with accessible audio and video receive badges', async () => {
  const { verifiedEditions, labelMovies } = await import('../lib/providers/editions')
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    if (calls % 6 === 1) return new Response(null, { status: 403 })
    if (calls % 6 === 2) return new Response('not a manifest')
    return new Response('#EXTM3U\n#EXT-X-STREAM-INF:CODECS="mp4a.40.2,avc1",RESOLUTION=1280x720\n')
  }
  assert.deepEqual(await verifiedEditions('tv/45139/1/1'), [])
  assert.equal(calls, 0)
  const { items } = await labelMovies<{ items: import('../lib/model').Item[] }>({
    items: [
      { kind: 'movies', type: 'movie', title: 'Jesus', id: '45139', sub: '', lang: 'ta' },
      { kind: 'movies', type: 'movie', title: 'Other', id: '1', sub: '', lang: 'ta' },
    ],
  })
  assert.deepEqual(items[0].audioLabels, ['Hindi', 'Telugu', 'Malayalam', 'Kannada'])
  assert.equal(items[1].audioLabels, undefined)
})
