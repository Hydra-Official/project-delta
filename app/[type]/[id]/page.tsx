import { regions } from '../../../lib/model'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { Logo, Metadata, Save } from '../../common'
import { detail } from '../../../lib/providers/tmdb'
import Player from './player'
import { playbackSources } from '../../../lib/providers/registry'
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ type: string; id: string }>
  searchParams: Promise<Record<string, string>>
}) {
  const { type, id } = await params,
    p = await searchParams
  if (!['movie', 'tv'].includes(type) || !/^\d{1,10}$/.test(id)) notFound()
  const positive = (s: string) => (/^([1-9]\d{0,3})$/.test(s) ? s : '1')
  const season = positive(p.season),
    episode = positive(p.episode)
  const path = type + '/' + id + (type === 'tv' ? '/' + season + '/' + episode : '')
  const region = Object.hasOwn(regions, p.region) ? p.region : 'IN'
  const [{ item: x, demo, availability }, extras] = await Promise.all([
    detail(type, id, region),
    playbackSources(path, region),
  ])
  if (!x)
    return (
      <main>
        <Logo />
        <h1>Title unavailable</h1>
        <p>TMDB could not load this title. Check your connection and API credentials.</p>
        <a href="/">Return home</a>
      </main>
    )
  return (
    <>
      <header>
        <Logo />
        <a className="back" href={p.from?.startsWith('/?') ? p.from : '/'}>
          <ArrowLeft /> Back to browse
        </a>
        {demo && <small>Demo mode</small>}
      </header>
      <main className="detail">
        {x.backdrop && <img className="detailBackdrop" src={x.backdrop} alt="" />}
        <section className="detailTop">
          {x.image && <img className="cover" alt="" src={x.image} />}
          <div>
            <div className="eyebrow">{type === 'movie' ? 'Movie' : 'TV series'}</div>
            <h1>{x.title}</h1>
            <Metadata x={x} />
            <p>{x.overview}</p>
            <div className="actions">
              <Save x={x} />
              <a
                href={'https://www.themoviedb.org/' + type + '/' + id}
                target="_blank"
                rel="noreferrer"
              >
                View on TMDB <ExternalLink size={16} />
              </a>
            </div>
          </div>
        </section>
        {type === 'tv' && (
          <form className="episodes">
            <input type="hidden" name="region" value={region} />
            <label>
              Season <input type="number" min="1" max="9999" name="season" defaultValue={season} />
            </label>
            <label>
              Episode{' '}
              <input type="number" min="1" max="9999" name="episode" defaultValue={episode} />
            </label>
            <button className="soft">Load episode</button>
          </form>
        )}
        <Player
          key={path}
          x={x}
          extras={extras}
          path={path}
          hasSrc={process.env.VIDSRC_BASE_URL !== 'off'}
          hasBolt={process.env.VIDBOLT_BASE_URL !== 'off'}
          play={p.play === '1'}
          initialTrailer={p.trailer === '1'}
        />
        {availability?.link && (
          <section className="availability">
            <h2>Where to watch in {regions[region as keyof typeof regions]}</h2>
            {availability.free?.length ? (
              <p>Free on {availability.free.map((v) => v.provider_name).join(', ')}</p>
            ) : null}
            {availability.flatrate?.length ? (
              <p>Subscription on {availability.flatrate.map((v) => v.provider_name).join(', ')}</p>
            ) : null}
            <div className="actions">
              <a className="soft" href={availability.link} target="_blank" rel="noreferrer">
                See options on TMDB <ExternalLink size={16} />
              </a>
              <small>Availability data from JustWatch</small>
            </div>
          </section>
        )}
      </main>
    </>
  )
}
