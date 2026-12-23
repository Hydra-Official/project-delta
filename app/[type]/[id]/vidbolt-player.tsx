'use client'

import { useEffect, useRef, useState } from 'react'
import { PlaybackFrame } from '../../playback-frame'
import {
  isTamil,
  isQuality,
  qualityKey,
  preferredTrack,
  vidBoltPanel,
  type VidBoltOption,
} from '../../../lib/providers/playback'

function audioLabel(track: VidBoltOption) {
  return isTamil(track) && !track.label.includes('தமிழ்') ? 'Tamil (தமிழ்)' : track.label
}

export default function VidBoltPlayer({ url, onFailure }: { url: string; onFailure: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const manual = useRef<string | undefined>(undefined)
  const lastPreference = useRef<string | undefined>(undefined)
  const [qualities, setQualities] = useState<VidBoltOption[]>([])
  const [quality, setQuality] = useState('')
  const [tracks, setTracks] = useState<VidBoltOption[]>([])
  const [selected, setSelected] = useState('')
  const [settings, setSettings] = useState<VidBoltOption[]>([])
  const [group, setGroup] = useState('')
  const origin = new URL(url).origin

  function apply(row: VidBoltOption) {
    frame.current?.contentWindow?.postMessage(
      { type: 'mobile-option', option: row.option, value: row.value },
      origin,
    )
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== origin || event.source !== frame.current?.contentWindow) return
      const panel = vidBoltPanel(event.data)
      if (!panel) return

      const available = panel.options.filter((row) => row.option === 'audio')
      // A panel can describe just one group. Keep the other controls intact.
      if (panel.reportsQuality) {
        const levels = panel.options.filter(isQuality)
        const current = levels.find((row) => row.selected)
        setQualities(levels)
        setQuality(current ? qualityKey(current) : '')
      }
      if (panel.reportsAudio) {
        setTracks(available)
        const current = available.find((row) => row.selected)
        if (!available.some((t) => String(t.value) === manual.current)) manual.current = undefined
        const preferred = preferredTrack(available)
        const key = preferred ? String(preferred.value) : undefined
        const shouldSelect = manual.current === undefined && key !== lastPreference.current
        lastPreference.current = key
        const track = shouldSelect ? preferred : current
        setSelected(track ? String(track.value) : '')
        if (shouldSelect && track && track !== current && available.length > 1) {
          frame.current?.contentWindow?.postMessage(
            { type: 'mobile-option', option: 'audio', value: track.value },
            origin,
          )
        }
      }
      if (!panel.options.length && (panel.reportsAudio || panel.reportsQuality)) {
        setSettings([])
        dialog.current?.close()
      }
      if (panel.options.length) {
        setSettings(panel.options)
        setGroup(
          panel.options.some((row) => row.group === panel.group)
            ? panel.group
            : panel.options[0].group,
        )
        if (!dialog.current?.open) dialog.current?.showModal()
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [origin])

  function chooseQuality(row: VidBoltOption) {
    apply(row)
    setQuality(qualityKey(row))
  }

  function chooseAudio(value: string) {
    const track = tracks.find((row) => String(row.value) === value)
    if (track) {
      manual.current = value
      apply(track)
      setSelected(value)
    }
  }

  function audioControl() {
    if (tracks.length === 0) return <p>Audio languages available inside player</p>
    if (tracks.length === 1) return <p>Available Audio Languages · {audioLabel(tracks[0])}</p>
    return (
      <label>
        Available Audio Languages
        <select
          aria-label="Available Audio Languages"
          value={selected}
          onChange={(event) => chooseAudio(event.target.value)}
        >
          {!selected && (
            <option value="" disabled>
              Select audio
            </option>
          )}
          {tracks.map((track) => (
            <option key={track.value} value={track.value}>
              {audioLabel(track)}
            </option>
          ))}
        </select>
      </label>
    )
  }

  const groups = [...new Set(settings.map((row) => row.group))]
  return (
    <>
      <div className="videoQuality" aria-live="polite">
        Video quality
        {qualities.length < 2 ? (
          <span>{qualities[0]?.label ?? 'Check player settings'}</span>
        ) : (
          <select
            aria-label="Video quality"
            value={quality}
            onChange={(e) => {
              const row = qualities.find((item) => qualityKey(item) === e.target.value)
              if (row) chooseQuality(row)
            }}
          >
            {!quality && (
              <option disabled value="">
                Select quality
              </option>
            )}
            {qualities.map((row) => (
              <option key={qualityKey(row)} value={qualityKey(row)}>
                {row.label}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="audioPreference" aria-live="polite">
        {audioControl()}
      </div>
      <PlaybackFrame onFailure={onFailure} frame={frame} title="VidBolt player" url={url} />
      <dialog ref={dialog} className="playerSettings" aria-label="VidBolt player settings">
        <div className="sheet">
          <form method="dialog">
            <button className="soft">Close settings</button>
          </form>
          <div className="actions">
            {groups.map((name) => (
              <button
                key={name}
                className={name === group ? 'primary' : 'soft'}
                onClick={() => setGroup(name)}
              >
                {name}
              </button>
            ))}
          </div>
          {settings.some((row) => row.group === group && row.option === 'audio') ? (
            <div className="audioPreference">
              {tracks.length < 2 ? (
                audioControl()
              ) : (
                <div className="actions">
                  {tracks.map((row) => (
                    <button
                      className={String(row.value) === selected ? 'primary' : 'soft'}
                      key={row.value}
                      onClick={() => {
                        chooseAudio(String(row.value))
                        dialog.current?.close()
                      }}
                    >
                      {audioLabel(row)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="actions">
              {settings
                .filter((row) => row.group === group)
                .map((row) => (
                  <button
                    key={row.option + ':' + row.value}
                    className={
                      (isQuality(row) ? qualityKey(row) === quality : row.selected)
                        ? 'primary'
                        : 'soft'
                    }
                    onClick={() => {
                      if (isQuality(row)) chooseQuality(row)
                      else apply(row)
                      if (row.option === 'server') {
                        setQualities([])
                        setQuality('')
                        setTracks([])
                        setSelected('')
                        manual.current = undefined
                        lastPreference.current = undefined
                      }
                      dialog.current?.close()
                    }}
                  >
                    {row.label}
                  </button>
                ))}
            </div>
          )}
        </div>
      </dialog>
    </>
  )
}
