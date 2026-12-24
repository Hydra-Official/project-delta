'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Info, Play, TrendingUp, Star } from 'lucide-react'
import { Filters, Item } from '../lib/model'
import { movieGenres, MoviePage, SectionId, movieSections } from '../lib/movie-sections'
import { AudioBadges, Metadata, Save } from './common'

type Props = {
  toolbar: React.ReactNode
  spotlight: boolean
  filters: Filters
  section: SectionId | ''
  page: number
  navigate: (section: SectionId | '', page?: number) => void
  moviePath: (item: Item, play?: boolean) => string
}
export function MovieCards({ items, moviePath }: { items: Item[]; moviePath: Props['moviePath'] }) {
  return (
    <>
      {items.map((item) => (
        <article className="movies" key={item.id}>
          <a className="card" href={moviePath(item)}>
            <div className="art" aria-hidden="true">
              <span className="fallback">{item.title}</span>
              {item.image && (
                <img
                  src={item.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              )}
              {item.rating && (
                <span className="rating">
                  <Star size={15} fill="#ffc34a" stroke="none" />
                  {item.rating}
                </span>
              )}
              <span className="onhover">
                <Play />
              </span>
            </div>
            <b>{item.title}</b>
            <small>{[item.year, item.lang?.toUpperCase()].filter(Boolean).join(' • ')}</small>
          </a>
          <AudioBadges x={item} href={moviePath(item)} />
          <Save x={item} />
        </article>
      ))}
    </>
  )
}
function Skeleton({ name }: { name: string }) {
  return (
    <div role="status" aria-label={'Loading ' + name} className="posterSkeletons">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  )
}
function Carousel({
  title,
  items,
  moviePath,
}: {
  title: string
  items: Item[]
  moviePath: Props['moviePath']
}) {
  const track = useRef<HTMLDivElement>(null)
  const [bounds, setBounds] = useState({ start: true, end: false })
  useEffect(() => {
    const el = track.current!
    const update = () => {
      const start = el.scrollLeft <= 2,
        end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
      setBounds((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
    }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    el.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', update)
    }
  }, [items])
  const scroll = (direction: number) =>
    track.current?.scrollBy({
      left: direction * track.current.clientWidth * 0.85,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  return (
    <div className="carousel">
      <button
        className="carouselArrow previous"
        disabled={bounds.start}
        aria-label={'Previous ' + title + ' movies'}
        onClick={() => scroll(-1)}
      >
        <ChevronLeft />
      </button>
      <div
        className="movieTrack"
        ref={track}
        tabIndex={0}
        role="region"
        aria-label={title + ' movie carousel'}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault()
            scroll(e.key === 'ArrowRight' ? 1 : -1)
          }
        }}
      >
        <MovieCards items={items} moviePath={moviePath} />
      </div>
      <button
        className="carouselArrow next"
        disabled={bounds.end}
        aria-label={'Next ' + title + ' movies'}
        onClick={() => scroll(1)}
      >
        <ChevronRight />
      </button>
    </div>
  )
}
export default function MovieBrowse({
  toolbar,
  spotlight,
  filters,
  section,
  page,
  navigate,
  moviePath,
}: Props) {
  const [rows, setRows] = useState<Partial<Record<SectionId, MoviePage>>>({})
  const controller = useRef<AbortController | null>(null)
  const [slide, setSlide] = useState(0)
  const definitions = section ? movieSections.filter((s) => s.id === section) : movieSections
  useEffect(() => {
    const ctrl = new AbortController()
    controller.current = ctrl
    const pending = [...definitions]
    async function worker() {
      while (pending.length && !ctrl.signal.aborted) {
        const definition = pending.shift()!
        const id = definition.id
        try {
          const query = new URLSearchParams({ ...filters, page: String(section ? page : 1) })
          const response = await fetch('/api/movies/' + id + '?' + query, { signal: ctrl.signal })
          if (!response.ok) throw Error()
          const result: MoviePage = await response.json()
          if (!ctrl.signal.aborted) setRows((old) => ({ ...old, [id]: result }))
        } catch {
          if (!ctrl.signal.aborted)
            setRows((old) => ({
              ...old,
              [id]: {
                items: [],
                page,
                totalPages: 0,
                totalResults: 0,
                status: 'error',
                note: 'Unable to load this section. Check your connection and try again.',
              },
            }))
        }
      }
    }
    void Promise.all(Array.from({ length: 4 }, () => worker()))
    return () => ctrl.abort()
  }, [filters, section, page])
  // Tamil originals lead the featured selection. All items originate in Discover.
  const featured = [...(rows.tamil?.items || []), ...(rows.trending?.items || [])]
    .filter((x, i, a) => x.backdrop && a.findIndex((y) => y.id === x.id) === i)
    .slice(0, 5)
  const hero = rows.tamil && featured[slide % featured.length]
  const touch = useRef<{ x: number; y: number } | null>(null)
  function step(by: number) {
    setSlide((n) => (n + by + featured.length) % featured.length)
  }
  async function retrySection(id: SectionId) {
    const ctrl = controller.current
    if (!ctrl || ctrl.signal.aborted) return
    setRows((old) => ({ ...old, [id]: undefined }))
    try {
      const query = new URLSearchParams({ ...filters, page: String(section ? page : 1) })
      const r = await fetch('/api/movies/' + id + '?' + query, { signal: ctrl.signal })
      if (!r.ok) throw Error()
      const result: MoviePage = await r.json()
      if (!ctrl.signal.aborted) setRows((old) => ({ ...old, [id]: result }))
    } catch {
      if (!ctrl.signal.aborted)
        setRows((old) => ({
          ...old,
          [id]: {
            items: [],
            page,
            totalPages: 0,
            totalResults: 0,
            status: 'error',
            note: 'Unable to load this section. Please try again.',
          },
        }))
    }
  }
  return (
    <div className="movieBrowse">
      {spotlight &&
        !section &&
        (hero ? (
          <section
            className="hero"
            aria-label="Featured"
            onTouchStart={(e) => {
              const t = e.touches[0]
              touch.current = { x: t.clientX, y: t.clientY }
            }}
            onTouchEnd={(e) => {
              const start = touch.current
              touch.current = null
              if (!start) return
              const dx = e.changedTouches[0].clientX - start.x,
                dy = e.changedTouches[0].clientY - start.y
              if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1)
            }}
          >
            {featured.map((x, i) => (
              <img
                key={x.id}
                className={x === hero ? 'show' : ''}
                src={x.backdrop}
                alt=""
                fetchPriority={i === 0 ? 'high' : 'low'}
              />
            ))}
            <div className="shade" />
            <div className="copy" key={hero.id} aria-live="polite">
              <div className="eyebrow">
                {hero.lang === 'ta' ? 'Tamil spotlight' : 'Featured movie'}
              </div>
              <h1 className={hero.title.length > 20 ? 'long' : ''}>{hero.title}</h1>
              <Metadata
                x={{
                  ...hero,
                  sub:
                    hero.genreIds
                      ?.map((id) => movieGenres[id])
                      .filter(Boolean)
                      .slice(0, 3)
                      .join(' • ') || hero.sub,
                }}
              />
              <p>{hero.overview}</p>
              <div className="actions">
                <a className="primary" href={moviePath(hero, true)}>
                  <Play size={18} fill="currentColor" />
                  Watch Movie
                </a>
                <a className="soft" href={moviePath(hero)}>
                  <Info size={18} />
                  More Info
                </a>
                <Save x={hero} />
              </div>
            </div>
            {featured.length > 1 && (
              <>
                <div className="dots">
                  <button aria-label="Previous feature" onClick={() => step(-1)}>
                    <ChevronLeft />
                  </button>
                  {featured.map((x, i) => (
                    <button
                      key={x.id}
                      aria-pressed={x.id === hero.id}
                      aria-label={'Feature ' + x.title}
                      className={x.id === hero.id ? 'active' : ''}
                      onClick={() => setSlide(i)}
                    >
                      <img src={x.backdrop} alt="" />
                    </button>
                  ))}
                  <button aria-label="Next feature" onClick={() => step(1)}>
                    <ChevronRight />
                  </button>
                </div>
              </>
            )}
          </section>
        ) : !rows.tamil || !rows.trending ? (
          <div className="hero skeleton" role="status" aria-label="Loading featured movie" />
        ) : null)}
      {toolbar}
      {section && (
        <button className="backToRows" onClick={() => navigate('')}>
          <ArrowLeft size={18} />
          All movie collections
        </button>
      )}
      {definitions.map((definition) => {
        const data = rows[definition.id],
          title = definition.title
        return (
          <section className="movieRow" aria-label={title} key={definition.id}>
            <div className="rowhead">
              <div>
                {section ? (
                  <h1>{title}</h1>
                ) : (
                  <h2>
                    {definition.id === 'trending' && <TrendingUp />}
                    {title}
                  </h2>
                )}
                {section && 'description' in definition && (
                  <p className="rowDescription">{definition.description}</p>
                )}
              </div>
              {!section && (
                <button aria-label={'View all ' + title} onClick={() => navigate(definition.id)}>
                  View All
                  <ChevronRight size={17} />
                </button>
              )}
            </div>
            {!data ? (
              <Skeleton name={title} />
            ) : (
              <>
                {data.note && (
                  <p className="note" role={data.status === 'error' ? 'alert' : undefined}>
                    {data.note}
                    {data.status === 'error' && (
                      <button onClick={() => retrySection(definition.id)}>Retry</button>
                    )}
                  </p>
                )}
                {data.items.length ? (
                  section ? (
                    <div className="grid">
                      <MovieCards items={data.items} moviePath={moviePath} />
                    </div>
                  ) : (
                    <Carousel title={title} items={data.items} moviePath={moviePath} />
                  )
                ) : (
                  !data.note && (
                    <p className="empty">
                      No movies match these filters. Try another language, genre, year or region.
                    </p>
                  )
                )}
                {section && (data.status === 'ok' || data.status === 'unverified') && (
                  <div className="pagination" aria-label="Catalog pages">
                    <button
                      className="soft"
                      disabled={page <= 1}
                      onClick={() => navigate(section, page - 1)}
                    >
                      <ChevronLeft size={18} />
                      Previous
                    </button>
                    <span aria-live="polite">
                      {data.totalPages ? 'Page ' + page + ' of ' + data.totalPages : 'No results'}
                      {data.totalResults > 0 &&
                        ' • ' + data.totalResults.toLocaleString() + ' movies'}
                    </span>
                    <button
                      className="soft"
                      disabled={!data.totalPages || page >= data.totalPages}
                      onClick={() => navigate(section, page + 1)}
                    >
                      Next
                      <ChevronRight size={18} />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}
