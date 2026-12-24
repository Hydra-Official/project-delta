'use client'
import { useEffect, useRef, useState } from 'react'
import {
  Search,
  Bookmark,
  Play,
  ChevronRight,
  ChevronDown,
  Star,
  ChevronLeft,
  LayoutGrid,
  Clapperboard,
  Swords,
  MonitorPlay,
  SlidersHorizontal,
  X,
  ArrowRight,
  Globe,
  History,
  Compass,
  House,
  ExternalLink,
  Settings,
  TriangleAlert,
} from 'lucide-react'
import {
  Data,
  defaults,
  Filters,
  filters,
  Item,
  Kind,
  kinds,
  labels,
  matches,
  providers,
  regions,
  uid,
} from '../lib/model'
import { AudioBadges, Logo, Save, Metadata } from './common'
import { useShelf } from './storage'
import Content from './content'
import MovieBrowse from './movie-browse'
import { movieGenres, sectionId, pageNumber, SectionId } from '../lib/movie-sections'
const icons = {
  all: LayoutGrid,
  movies: Clapperboard,
  anime: Swords,
  videos: MonitorPlay,
}
const tabs = { all: 'All', ...labels }
type Tab = keyof typeof tabs
type Results = Partial<Record<Kind, Data>>
type View = 'home' | 'explore' | 'library'
type State = Filters & {
  view: View
  tab: Tab
  section: SectionId | ''
  page: string
  cursor: string
}
const start: State = { ...defaults, view: 'home', tab: 'all', section: '', page: '1', cursor: '' }
function stateFromLocation() {
  const p = new URLSearchParams(location.search),
    t = p.get('tab') || '',
    v = p.get('view')
  return {
    ...filters(p),
    section: sectionId(p.get('section')),
    cursor: (p.get('cursor') || '').slice(0, 512),
    page: String(pageNumber(p.get('page'))),
    view: v === 'library' || v === 'explore' ? v : 'home',
    tab: Object.hasOwn(tabs, t) ? (t as Tab) : 'all',
  } as State
}
function homeUrl(s: State) {
  const p = new URLSearchParams()
  for (const key of Object.keys(start) as (keyof State)[])
    if (s[key] !== start[key]) p.set(key, s[key])
  return p.size ? '/?' + p : '/'
}
function Dialog({ close, children }: { close: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="sheet">
        <button className="icon close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export default function Hub() {
  const [s, set] = useState<State>(start),
    [text, type] = useState(''),
    [ready, init] = useState(false),
    [more, expand] = useState(true),
    [revision, reload] = useState(0)
  const [data, put] = useState<Results>({}),
    [item, select] = useState<Item>(),
    [about, showAbout] = useState(false),
    [hist, switchList] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const { q, view, tab, region, lang, genre, year, section, page } = s
  const library = view === 'library',
    home = view === 'home' && !q && tab === 'all' && !lang
  const saved = useShelf('saved'),
    historyList = useShelf('history')
  const list = (hist ? historyList : saved).filter(
    (x) => (tab === 'all' || x.kind === tab) && matches(x, s),
  )
  const browsingMovies = !library && !q && (tab === 'all' || tab === 'movies')
  const categories = (tab === 'all' ? kinds : [tab]).filter(
    (k) => !browsingMovies || k !== 'movies',
  )
  function change(p: Partial<State>, replace = false) {
    const next = { ...s, ...p, page: p.page || '1', cursor: p.cursor || '' }
    if (p.tab !== undefined || p.q) next.section = ''
    window.history[replace ? 'replaceState' : 'pushState'](null, '', homeUrl(next))
    set(next)

    if (p.q !== undefined) type(p.q)
    if (!replace || next.q !== q) window.scrollTo(0, 0)
  }
  useEffect(() => {
    const restore = () => {
      const next = stateFromLocation()
      set(next)
      type(next.q)
      expand(true)
      init(true)
    }
    restore()
    function key(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !document.querySelector('dialog') &&
        document.activeElement !== input.current
      ) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('popstate', restore)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('popstate', restore)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    if (text.trim() === q) return
    const t = setTimeout(() => change({ q: text.trim() }, true), 400)
    return () => clearTimeout(t)
  }, [text, s])
  useEffect(() => {
    if (!ready || library) return
    const ctrl = new AbortController()
    put({})
    const params = new URLSearchParams({
      q,
      region,
      lang,
      genre,
      year,
      page: tab === 'all' ? '1' : page,
      cursor: tab === 'videos' ? s.cursor : '',
    })
    async function update(kind: Kind) {
      try {
        const r = await fetch('/api/catalog/' + kind + '?' + params, { signal: ctrl.signal })
        if (!r.ok) throw Error()
        const result: Data = await r.json()
        if (!ctrl.signal.aborted) put((old) => ({ ...old, [kind]: result }))
      } catch {
        if (!ctrl.signal.aborted)
          put((old) => ({
            ...old,
            [kind]: {
              items: old[kind]?.items || [],
              note: providers[kind] + ' unavailable. Please retry.',
            },
          }))
      }
    }
    for (const kind of categories) {
      void update(kind)
    }
    return () => {
      ctrl.abort()
    }
  }, [ready, q, region, lang, tab, library, revision, genre, year, browsingMovies, page, s.cursor])
  function path(x: Item, play = false) {
    return (
      '/' +
      x.type +
      '/' +
      x.id +
      '?region=' +
      region +
      '&from=' +
      encodeURIComponent(homeUrl(s)) +
      (play ? '&play=1' : '')
    )
  }
  function open(x: Item) {
    if (x.type) location.assign(path(x))
    else select(x)
  }
  function grid(items: Item[]) {
    return (
      <div className="grid">
        {items.map((x) => (
          <article className={x.kind} key={uid(x)}>
            <button className="card" aria-description={x.access} onClick={() => open(x)}>
              <div className="art" aria-hidden="true">
                <span className="fallback">{x.title}</span>
                {x.image && (
                  <img
                    key={x.image}
                    loading="lazy"
                    alt=""
                    src={x.image}
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                )}
                {x.rating && (
                  <span className="rating">
                    <Star fill="#ffc34a" stroke="none" size={15} />
                    {x.rating}
                  </span>
                )}
                {x.access && <span className="rating">{x.access}</span>}
                <span className="onhover">{x.embed || x.type ? <Play /> : <ExternalLink />}</span>
              </div>
              <b>{x.title}</b>
              <small>{x.year ? x.year + ' • ' + (x.type === 'tv' ? 'TV' : 'Movie') : x.sub}</small>
              <span className="action">
                {x.type || x.embed ? 'Watch' : 'Open in Provider'} <ArrowRight size={13} />
              </span>
            </button>
            {x.type === 'movie' && <AudioBadges x={x} href={path(x)} />}
            <Save x={x} />
          </article>
        ))}
      </div>
    )
  }
  const nav = (v: View, name: string, Icon: typeof House) => (
    <button
      aria-current={view === v ? 'page' : undefined}
      className={view === v ? 'current' : ''}
      onClick={() => {
        change({ view: v, tab: 'all', q: '', section: '' })
        expand(true)
      }}
    >
      <Icon />
      {name}
    </button>
  )
  const toolbar = (
    <div className="filters">
      <div className="tabs">
        {(Object.keys(tabs) as Tab[]).map((k) => {
          const Icon = icons[k]
          return (
            <button
              key={k}
              className={k + (tab === k ? ' active' : '')}
              aria-pressed={tab === k}
              onClick={() => change({ tab: k })}
            >
              <Icon />
              {tabs[k]}
            </button>
          )
        })}
      </div>
      <button
        className={'filter icon ' + (more || lang || year || genre ? 'saved' : '')}
        aria-label="Filters"
        aria-expanded={more}
        onClick={() => expand(!more)}
      >
        <SlidersHorizontal />
      </button>
      <div className={more ? 'options' : 'options collapsed'}>
        <label>
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => change({ lang: e.target.value })}
          >
            <option value="">All languages</option>
            <option value="ta">Tamil</option>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="te">Telugu</option>
            <option value="ml">Malayalam</option>
            <option value="kn">Kannada</option>
            <option value="ja">Japanese</option>
          </select>
          <ChevronDown size={15} />
        </label>
        <label>
          <select
            aria-label="Genre"
            value={genre}
            onChange={(e) => change({ genre: e.target.value })}
          >
            <option value="">All genres</option>
            {Object.entries(movieGenres).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
        <label>
          <select
            aria-label="Release year"
            value={year}
            onChange={(e) => change({ year: e.target.value })}
          >
            <option value="">All years</option>
            {Array.from({ length: new Date().getUTCFullYear() - 1874 + 6 }, (_, i) =>
              String(new Date().getUTCFullYear() + 5 - i),
            ).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
        {(lang || genre || year || region !== 'IN') && (
          <button
            title="Reset filters"
            aria-label="Reset filters"
            onClick={() => {
              change({ lang: '', genre: '', year: '', region: 'IN' })
            }}
          >
            <X size={17} />
          </button>
        )}
      </div>
    </div>
  )
  return (
    <>
      <header className={browsingMovies && view === 'home' && !section ? 'overlay' : ''}>
        <Logo />
        <nav>
          {nav('home', 'Home', House)}
          {nav('explore', 'Explore', Compass)}
          {nav('library', 'My Library', Bookmark)}
        </nav>
        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            change({ q: text.trim() }, true)
            input.current?.blur()
          }}
        >
          <Search />
          <input
            aria-label="Search entertainment"
            ref={input}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                change({ q: '' }, true)
                input.current?.blur()
              }
            }}
            maxLength={120}
            value={text}
            onChange={(e) => type(e.target.value)}
            autoComplete="off"
            placeholder="Search"
          />
          {!text && (
            <span className="hint">
              {library ? 'Search your library' : 'Search all categories…'}
            </span>
          )}
          {text ? (
            <button type="button" aria-label="Clear search" onClick={() => change({ q: '' }, true)}>
              <X />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </form>
        <button
          className="about"
          aria-label="Settings and About delta"
          title="Settings and About delta"
          onClick={() => showAbout(true)}
        >
          <Settings />
        </button>
        <label className="region">
          <Globe />
          {region}
          <ChevronDown size={14} />
          <select
            aria-label="Region"
            value={region}
            onChange={(e) => change({ region: e.target.value })}
          >
            {Object.entries(regions).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </header>
      <main>
        {!home && !browsingMovies && (
          <div className="heading">
            <h1 aria-live="polite">
              {library
                ? 'My Library'
                : q
                  ? 'Results for “' + q + '”'
                  : tab === 'all'
                    ? 'Explore'
                    : labels[tab]}
            </h1>
            {library && (
              <div className="actions">
                <button className={!hist ? 'primary' : 'soft'} onClick={() => switchList(false)}>
                  <Bookmark />
                  Bookmarks
                </button>
                <button className={hist ? 'primary' : 'soft'} onClick={() => switchList(true)}>
                  <History />
                  History
                </button>
              </div>
            )}
          </div>
        )}
        {!browsingMovies && toolbar}
        {browsingMovies && !ready && (
          <div className="hero skeleton" role="status" aria-label="Loading featured movie" />
        )}
        {browsingMovies && ready && (
          <MovieBrowse
            toolbar={toolbar}
            spotlight={view === 'home'}
            key={[lang, genre, year, region, section, page].join('|')}
            filters={s}
            section={section}
            page={Number(page)}
            navigate={(section, page = 1) => change({ section, page: String(page) })}
            moviePath={path}
          />
        )}
        {library ? (
          list.length ? (
            grid(list)
          ) : (
            <p className="empty">
              {q || tab !== 'all' || lang
                ? 'No matching titles.'
                : hist
                  ? 'Start watching to see your history.'
                  : 'Bookmark a title to save it here.'}
            </p>
          )
        ) : (
          (section && browsingMovies ? [] : categories).map((kind) => {
            const group = data[kind],
              Icon = icons[kind]
            const name = labels[kind]
            const limit = kind === 'videos' ? 3 : 6
            return (
              <section className="row" key={kind} aria-label={labels[kind]}>
                <div className="rowhead">
                  <h2>
                    <Icon />
                    {name}
                    {home && kind !== 'movies' && group?.demo && (
                      <small className="sampleTag">Demo</small>
                    )}
                  </h2>
                  {tab === 'all' && (
                    <button
                      onClick={() => change({ tab: kind })}
                      aria-label={'View all ' + labels[kind]}
                    >
                      View All <ChevronRight size={17} />
                    </button>
                  )}
                </div>
                {group?.note &&
                  (!home ||
                    !group.demo ||
                    !group.items.length ||
                    group.note.includes('unavailable')) && (
                    <p className="note">
                      <TriangleAlert size={16} />
                      {group.note}
                      {group.note.includes('unavailable') && (
                        <button onClick={() => reload(revision + 1)}>Retry</button>
                      )}
                    </p>
                  )}
                {!group ? (
                  <div aria-label={'Loading ' + name} role="status" className="skeleton" />
                ) : group.items.length ? (
                  grid(tab === 'all' ? group.items.slice(0, limit) : group.items)
                ) : (
                  <p className="empty">
                    No matches in {labels[kind]}. Try another search or filter.
                  </p>
                )}
                {tab !== 'all' && group && (
                  <div className="pagination" aria-label="Catalog pages">
                    <button
                      className="soft"
                      disabled={Number(page) <= 1}
                      onClick={() =>
                        change({ page: String(Number(page) - 1), cursor: group.prevCursor })
                      }
                    >
                      <ChevronLeft size={18} />
                      Previous
                    </button>
                    <span aria-live="polite">Page {page}</span>
                    <button
                      className="soft"
                      disabled={!group.hasNext || Number(page) >= 500}
                      onClick={() =>
                        change({ page: String(Number(page) + 1), cursor: group.nextCursor })
                      }
                    >
                      Next
                      <ChevronRight size={18} />
                    </button>
                  </div>
                )}
              </section>
            )
          })
        )}
      </main>
      {about && (
        <Dialog close={() => showAbout(false)}>
          <h2>About delta</h2>
          <a className="soft settingsLink" href="/settings/providers">
            <Settings size={17} /> Provider settings
          </a>
          <a className="credit" href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
            <img width="96" src="/tmdb.svg" alt="TMDB" />
          </a>
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        </Dialog>
      )}
      {item && (
        <Dialog close={() => select(undefined)}>
          <Content x={item} />
        </Dialog>
      )}
    </>
  )
}
