'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Minimize, Play, RefreshCw } from 'lucide-react'
import { youtubeEmbed } from '../../../lib/providers/links'
import { vidSrcPlayback } from '../../../lib/providers/playback'
import type { Source } from '../../../lib/providers/select-player'
import type { Item } from '../../../lib/model'
import { record } from '../../storage'
import VidBoltPlayer from './vidbolt-player'
import EditionPlayer from './edition-player'
import type { Edition } from '../../../lib/providers/editions'
import { PlaybackFrame } from '../../playback-frame'

type Mode = 'edition' | 'idle' | 'checking' | 'movie' | 'trailer' | 'failed'
export default function Player({
  x,
  path,
  hasSrc,
  hasBolt,
  extras,
  editions,
  originalLanguage,
  requestedAudio,
  play,
  initialTrailer = false,
}: {
  x: Item
  path: string
  hasSrc: boolean
  hasBolt: boolean
  extras: Source[]
  editions: Edition[]
  originalLanguage?: string
  requestedAudio?: string
  play: boolean
  initialTrailer?: boolean
}) {
  const panel = useRef<HTMLElement>(null)
  const position = useRef(0)
  const requested = requestedAudio ? editions.find((e) => e.code === requestedAudio) : editions[0]
  const [edition, setEdition] = useState<Edition | undefined>(requested)
  const [missingAudio, setMissingAudio] = useState(Boolean(requestedAudio && !requested))
  const [sub, setSub] = useState('')
  const [mode, setMode] = useState<Mode>(
    initialTrailer
      ? 'trailer'
      : missingAudio
        ? 'idle'
        : play
          ? edition
            ? 'edition'
            : 'checking'
          : 'idle',
  )
  const [source, setSource] = useState<Source>()
  const [skip, setSkip] = useState<string[]>([])
  const count = Number(hasSrc) + Number(hasBolt) + extras.length
  const direct = mode === 'edition'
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

  function exitFullscreen() {
    if (panel.current && document.fullscreenElement === panel.current)
      void document.exitFullscreen().catch(() => {})
  }
  useEffect(() => {
    if (mode === 'failed') exitFullscreen()
  }, [mode])

  function startPlayback() {
    // The browser requires a user gesture before the asynchronous source lookup.
    const element = panel.current
    if (element && document.fullscreenEnabled) {
      void element
        .requestFullscreen()
        .then(() => {
          if (element.querySelector('[data-playback-error]')) exitFullscreen()
        })
        .catch(showPlayer)
    } else showPlayer()
    if (!movie && !direct) {
      if (edition) chooseAudio(edition)
      else watch()
    }
  }

  function showPlayer() {
    panel.current?.querySelector('iframe')?.scrollIntoView({
      block: 'nearest',
      behavior: 'instant',
    })
  }
  useLayoutEffect(() => {
    if ((movie || direct) && (play || matchMedia('(max-width: 800px)').matches)) showPlayer()
  }, [movie, direct, edition, play])

  function chooseAudio(item: Edition) {
    if (direct && item === edition) {
      showPlayer()
      return
    }
    setMissingAudio(false)
    setEdition(item)
    setMode('edition')
  }

  function watch(excluded: string[] = []) {
    setMissingAudio(false)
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
        {!missingAudio && (count > 0 || edition) && (
          <button className="primary" disabled={checking} onClick={startPlayback}>
            <Play size={17} fill="currentColor" />
            {checking ? 'Finding a player…' : mode === 'failed' ? 'Retry' : 'Watch'}
          </button>
        )}
        {movie && source && count > 1 && (
          <button className="soft" onClick={() => watch([source.name])}>
            <RefreshCw size={16} />
            Try another source
          </button>
        )}
        {((mode === 'idle' && hasSrc && !edition) || (movie && src)) && (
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
      <button className="exitFullscreen" aria-label="Exit fullscreen" onClick={exitFullscreen}>
        <Minimize size={20} />
      </button>
      {originalLanguage && (
        <div className="originalLanguage">
          Original language <strong>{originalLanguage}</strong>
        </div>
      )}
      {mode === 'idle' && !editions.length && !missingAudio && count > 0 && (
        <p>Audio options depend on the player.</p>
      )}
      {missingAudio && (
        <p role="alert">The requested audio is unavailable. Playback has not started.</p>
      )}
      {editions.length > 0 && (
        <div role="group" aria-label="Available Audio Languages" className="languageButtons">
          <strong>Available Audio Languages</strong>
          {editions.map((item) => (
            <button
              key={item.url}
              className="soft"
              aria-pressed={direct && edition === item}
              onClick={() => chooseAudio(item)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
      {(edition || missingAudio) && count > 0 && (
        <button
          className="standardSource"
          onClick={() => {
            setEdition(undefined)
            watch()
          }}
        >
          Use standard player · Audio unverified
        </button>
      )}
      {direct && edition && (
        <EditionPlayer
          key={edition.url}
          edition={edition}
          position={position}
          failed={() => setMode('failed')}
          playing={() => record(x)}
        />
      )}
      {checking && (
        <p role="status">
          {skip.length ? 'Trying another source…' : 'Checking available players…'}
        </p>
      )}
      {mode === 'failed' && (
        <p role="alert" data-playback-error>
          {edition
            ? edition.label + ' playback failed. Retry or choose another language.'
            : 'No player is available right now. Please try again.'}
        </p>
      )}
      {!count && !edition && <p>Full playback unavailable for this title.</p>}
      {trailer && !x.trailer && <p>No supported trailer is available for this title.</p>}
      {movie && source?.name !== 'VidBolt' && (
        <div className="videoQuality">
          Video quality{' '}
          <span>{source?.maxQuality ? 'Up to ' + source.maxQuality : 'Check player settings'}</span>
        </div>
      )}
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
