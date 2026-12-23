'use client'
import { useEffect, useRef } from 'react'
export function PlaybackFrame({
  title,
  url,
  frame,
  blockPopups = true,
  onFailure,
}: {
  title: string
  url: string
  frame?: React.Ref<HTMLIFrameElement>
  blockPopups?: boolean
  onFailure?: () => void
}) {
  const loaded = useRef(false)
  const fail = useRef(onFailure)
  useEffect(() => {
    fail.current = onFailure
  }, [onFailure])
  useEffect(() => {
    if (!fail.current) return
    const timer = setTimeout(() => {
      if (!loaded.current) fail.current?.()
    }, 12000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <iframe
      ref={frame}
      onLoad={() => {
        loaded.current = true
      }}
      onError={onFailure}
      className="screen"
      title={title}
      src={url}
      sandbox={blockPopups ? 'allow-scripts allow-same-origin allow-presentation' : undefined}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  )
}
