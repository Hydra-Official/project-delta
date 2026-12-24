import { watchmode } from '../../../lib/providers/watchmode'
import { verifiedEditions } from '../../../lib/providers/editions'
import { regions } from '../../../lib/model'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { Logo, Metadata, Save } from '../../common'
import { detail } from '../../../lib/providers/tmdb'
import Player from './player'
import { playbackSources } from '../../../lib/providers/registry'
const languageNames = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' })
function originalLanguage(code?: string) {
  if (!code || !/^[a-z]{2,3}$/i.test(code) || ['xx', 'und', 'zxx'].includes(code)) return
  return code === 'ta' ? 'Tamil (தமிழ்)' : languageNames.of(code)
}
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
  const [{ item, demo }, extras, editions, streaming] = await Promise.all([
    detail(type, id),
    playbackSources(path, region),
    verifiedEditions(path),
    watchmode(type, id, region),
  ])
  if (!item)
    return (
      <main>
        <Logo />
        <h1>Title unavailable</h1>
        <p>TMDB could not load this title. Check your connection and API credentials.</p>
        <a href="/">Return home</a>
      </main>
    )
  const x =
    type === 'movie' && editions.length
      ? {
          ...item,
          audioLabels: editions.map((e) => e.label),
          audioCodes: editions.map((e) => e.code),
          audioChecked: Date.now(),
        }
      : item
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
          originalLanguage={originalLanguage(x.lang)}
          editions={editions}
          requestedAudio={typeof p.audio === 'string' ? p.audio : undefined}
          extras={extras}
          path={path}
          hasSrc={process.env.VIDSRC_BASE_URL !== 'off'}
          hasBolt={process.env.VIDBOLT_BASE_URL !== 'off'}
          play={p.play === '1'}
          initialTrailer={p.trailer === '1'}
        />
        {streaming && (
          <section className="availability" aria-label="Watchmode">
            <div className="actions">
              {streaming.offers.map((offer) => (
                <a
                  className="soft"
                  key={offer.url + offer.access}
                  href={offer.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {offer.name} · {offer.access} <ExternalLink size={16} />
                </a>
              ))}
            </div>
            {streaming.note && <p>{streaming.note}</p>}
            <small>
              Streaming links by{' '}
              <a href="https://www.watchmode.com/" target="_blank" rel="noreferrer">
                Watchmode
              </a>
            </small>
          </section>
        )}
      </main>
    </>
  )
}
