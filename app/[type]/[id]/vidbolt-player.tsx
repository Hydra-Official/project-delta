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
  const manual = useRef<VidBoltOption | undefined>(undefined)
  const lastPreference = useRef<string | undefined>(undefined)
  const [qualities, setQualities] = useState<VidBoltOption[]>([])
  const [quality, setQuality] = useState('')
  const [tracks, setTracks] = useState<VidBoltOption[]>([])
  const [selected, setSelected] = useState('')
  const [pending, setPending] = useState('')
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

      const available = panel.options.filter(
        (row) =>
          row.option === 'audio' &&
          String(row.value).trim() !== '' &&
          !/^(unknown|default|auto|track ?\d+|audio ?\d+)$/i.test(row.label.trim()),
      )
      // A panel can describe just one group. Keep the other controls intact.
      if (panel.reportsQuality) {
        const levels = panel.options.filter(isQuality)
        const current = levels.find((row) => row.selected)
        setQualities(levels)
        setQuality(current ? qualityKey(current) : '')
      }
      if (panel.reportsAudio) {
        setTracks([...available].sort((a, b) => Number(isTamil(b)) - Number(isTamil(a))))
        setPending('')
        const current = available.find((row) => row.selected)
        const withdrawn =
          manual.current !== undefined &&
          !available.some(
            (t) => t.value === manual.current?.value && t.label === manual.current.label,
          )
        if (withdrawn)
          setPending('Your selected audio is no longer available. Choose another track.')
        const preferred = preferredTrack(available)
        const key = preferred ? String(preferred.value) : undefined
        const shouldSelect = manual.current === undefined && key !== lastPreference.current
        lastPreference.current = key
        const track = shouldSelect ? preferred : current
        setSelected(current ? String(current.value) : '')
        if (!withdrawn && manual.current && current?.value !== manual.current.value)
          setPending('The player has not confirmed the requested audio. Check the player settings.')
        if (
          !manual.current &&
          preferred &&
          isTamil(preferred) &&
          current !== preferred &&
          !shouldSelect
        )
          setPending('The player has not confirmed Tamil audio. Check the player settings.')
        if (shouldSelect && track && track !== current) {
          setPending(audioLabel(track) + ' requested. Check audio inside the player.')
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
      manual.current = track
      apply(track)
      setPending(audioLabel(track) + ' requested. Check audio inside the player.')
    }
  }

  function audioControl() {
    if (tracks.length === 0) return pending ? <p role="alert">{pending}</p> : null
    return (
      <div className="languageButtons" role="group" aria-label="Available Audio Languages">
        <strong>Available Audio Languages</strong>
        {tracks.map((track) => (
          <button
            key={track.value}
            className="soft"
            aria-pressed={!pending && String(track.value) === selected}
            onClick={() => {
              chooseAudio(String(track.value))
              dialog.current?.close()
            }}
          >
            {audioLabel(track)}
          </button>
        ))}
        {pending && <p role="status">{pending}</p>}
      </div>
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
            <div className="audioPreference">{audioControl()}</div>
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
                        setPending('')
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
