'use client'
import { useEffect, useRef, useState } from 'react'
import type { Edition } from '../../../lib/providers/editions'
import { PlaybackFrame } from '../../playback-frame'

// The publisher's official Mux iframe implements the player.js receiver.
export default function EditionPlayer({
  edition,
  position,
  failed,
  playing,
}: {
  edition: Edition
  position: React.RefObject<number>
  failed: () => void
  playing: () => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [url] = useState(() => edition.url + '?autoplay&start-time=' + Math.floor(position.current))
  const [runtime, setRuntime] = useState<number>()
  const [started, start] = useState(false)
  useEffect(() => {
    const origin = new URL(url).origin
    const target = frame.current?.contentWindow
    // An iframe load event may be an HTTP error document. Require player readiness.
    const timeout = started ? undefined : setTimeout(failed, 15000)
    function receive(e: MessageEvent) {
      if (!target || e.source !== target || e.origin !== origin) return
      let data = e.data
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data)
        } catch {
          return
        }
      }
      if (data?.context !== 'player.js') return
      if (data.event === 'ready') {
        clearTimeout(timeout)
        for (const value of ['timeupdate', 'error', 'ended'])
          target.postMessage(
            JSON.stringify({
              context: 'player.js',
              version: '0.0.11',
              method: 'addEventListener',
              value,
              listener: value,
            }),
            origin,
          )
      }
      if (data.event === 'error') failed()
      if (data.event === 'ended') position.current = 0
      const seconds = data.value?.seconds
      if (data.event === 'timeupdate' && Number.isFinite(seconds) && seconds > 0) {
        position.current = seconds
        if (!started) {
          if (Number.isFinite(data.value.duration)) setRuntime(Math.round(data.value.duration / 60))
          start(true)
          playing()
        }
      }
    }
    window.addEventListener('message', receive)
    return () => {
      clearTimeout(timeout)
      window.removeEventListener('message', receive)
    }
  }, [url, position, failed, started, playing])
  return (
    <>
      <p role="status">
        {edition.provider} · {edition.label}
        {runtime && ' · ' + runtime + ' min'}
        {!started && ' · Press play inside the video if needed.'}
      </p>
      <PlaybackFrame
        frame={frame}
        url={url}
        title={edition.label + ' movie player'}
        onFailure={failed}
      />
    </>
  )
}
