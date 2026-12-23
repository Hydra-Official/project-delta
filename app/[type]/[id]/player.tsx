'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Play, RefreshCw } from 'lucide-react'
import { youtubeEmbed } from '../../../lib/providers/links'
import { vidSrcPlayback } from '../../../lib/providers/playback'
import type { Source } from '../../../lib/providers/select-player'
import type { Item } from '../../../lib/model'
import { record } from '../../storage'
import VidBoltPlayer from './vidbolt-player'
import { PlaybackFrame } from '../../playback-frame'

type Mode = 'idle' | 'checking' | 'movie' | 'trailer' | 'failed'
export default function Player({
  x,
  path,
  hasSrc,
  hasBolt,
  extras,
  play,
  initialTrailer = false,
}: {
  x: Item
  path: string
  hasSrc: boolean
  hasBolt: boolean
  extras: Source[]
  play: boolean
  initialTrailer?: boolean
}) {
  const panel = useRef<HTMLElement>(null)
  const [sub, setSub] = useState('')
  const [mode, setMode] = useState<Mode>(initialTrailer ? 'trailer' : play ? 'checking' : 'idle')
  const [source, setSource] = useState<Source>()
  const [skip, setSkip] = useState<string[]>([])
  const count = Number(hasSrc) + Number(hasBolt) + extras.length
  const movie = mode === 'movie'
  const trailer = mode === 'trailer'
  const checking = mode === 'checking'
  const src = source?.name === 'VidSrc'
  const url = trailer
    ? x.trailer && youtubeEmbed(x.trailer)
    : movie && source
      ? src
        ? vidSrcPlayback(source.url, sub)
        : source.url
      : undefined

  useEffect(() => {
    if (!checking) return
    const ctrl = new AbortController()
    async function choose() {
      const params = new URLSearchParams({ path, sub })
      skip.forEach((name) => params.append('skip', name))
      let next: Source | undefined
      try {
        const res = await fetch('/api/playback?' + params, {
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(9000)]),
        })
        if (res.ok) next = await res.json()
      } catch {
        /* A verified additional provider can still be available. */
      }
      if (ctrl.signal.aborted) return
      next ??= extras.find((item) => !skip.includes(item.name))
      setSource(next)
      setMode(next ? 'movie' : 'failed')
    }
    void choose()
    return () => ctrl.abort()
  }, [checking, path, skip, sub, extras])

  useEffect(() => {
    if (url) record(x)
  }, [url, x])

  function showPlayer() {
    panel.current?.querySelector('iframe')?.scrollIntoView({
      block: 'nearest',
      behavior: 'instant',
    })
  }
  useLayoutEffect(() => {
    if (movie && matchMedia('(max-width: 800px)').matches) showPlayer()
  }, [movie])

  function watch(excluded: string[] = []) {
    setSkip(excluded)
    setMode('checking')
  }
  function failed() {
    if (!source) return
    const excluded = [...skip, source.name]
    if (excluded.length >= count) setMode('failed')
    else watch(excluded)
  }

  return (
    <section ref={panel} className="playback">
      <div className="actions">
        {count > 0 && (
          <button
            className="primary"
            disabled={checking}
            onClick={() => (movie ? showPlayer() : watch())}
          >
            <Play size={17} fill="currentColor" />
            {checking ? 'Finding a player…' : mode === 'failed' ? 'Retry' : 'Watch'}
          </button>
        )}
        {x.trailer && (
          <button className="soft" onClick={() => setMode('trailer')}>
            <Play size={17} fill="currentColor" />
            Watch trailer
          </button>
        )}
        {movie && source && count > 1 && (
          <button className="soft" onClick={() => watch([source.name])}>
            <RefreshCw size={16} />
            Try another source
          </button>
        )}
        {((mode === 'idle' && hasSrc) || (movie && src)) && (
          <select
            aria-label="Preferred subtitles"
            value={sub}
            onChange={(e) => setSub(e.target.value)}
          >
            <option value="">Subtitles • Auto</option>
            <option value="ta">Tamil</option>
            <option value="en">English</option>
          </select>
        )}
      </div>
      {checking && (
        <p role="status">
          {skip.length ? 'Trying another source…' : 'Checking available players…'}
        </p>
      )}
      {mode === 'failed' && <p role="alert">No player is available right now. Please try again.</p>}
      {!count && <p>Full playback unavailable for this title.</p>}
      {trailer && !x.trailer && <p>No supported trailer is available for this title.</p>}
      {movie && source?.name !== 'VidBolt' && (
        <>
          <div className="videoQuality">
            Video quality{' '}
            <span>
              {source?.maxQuality ? 'Up to ' + source.maxQuality : 'Check player settings'}
            </span>
          </div>
          <p>Audio languages available inside player</p>
        </>
      )}
      {movie && src && <p>This player may open ad tabs.</p>}
      {url &&
        (movie && source?.name === 'VidBolt' ? (
          <VidBoltPlayer key={url} url={url} onFailure={failed} />
        ) : (
          <PlaybackFrame
            key={url}
            title={trailer ? 'Trailer player' : source?.name + ' player'}
            url={url}
            onFailure={movie ? failed : undefined}
            blockPopups={trailer || !src}
          />
        ))}
      {trailer && x.trailer && (
        <a href={'https://www.youtube.com/watch?v=' + x.trailer}>Open trailer on YouTube</a>
      )}
    </section>
  )
}
