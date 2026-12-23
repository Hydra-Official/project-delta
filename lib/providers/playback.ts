// VidSrc documents subtitle preferences separately from its playback controls.
export function vidSrcPlayback(src: string | undefined, subtitles: string) {
  if (!src) return undefined
  const url = new URL(src)
  url.searchParams.set('autoplay', '1')
  if (subtitles) url.searchParams.set('ds_lang', subtitles)
  else url.searchParams.delete('ds_lang')
  return url.toString()
}

export function vidBoltPlayback(src: string | undefined) {
  if (!src) return undefined
  const url = new URL(src)
  url.searchParams.set('mobileSheets', 'true')
  return url.toString()
}

export type VidBoltOption = {
  option: string
  value: string | number
  label: string
  group: string
  selected: boolean
  original: boolean
}

export function isQuality(row: VidBoltOption) {
  return row?.option === 'quality' || row?.option === 'sourceQuality'
}
export function qualityKey(row: VidBoltOption) {
  return row.option + ':' + row.value
}

export function vidBoltPanel(data: unknown) {
  if (!data || typeof data !== 'object' || !('type' in data) || data.type !== 'mobile-panel') return
  if (!('options' in data) || !Array.isArray(data.options)) return
  const options: VidBoltOption[] = []
  for (const row of data.options) {
    if (
      !row ||
      typeof row.option !== 'string' ||
      typeof row.label !== 'string' ||
      !row.label.trim()
    )
      continue
    if (typeof row.value !== 'string' && !Number.isFinite(row.value)) continue
    if (row.disabled === true || row.available === false) continue
    options.push({
      option: row.option,
      value: row.value,
      label: row.label,
      group: typeof row.group === 'string' ? row.group : 'Settings',
      selected: row.selected === true,
      original: row.original === true,
    })
  }
  return {
    reportsQuality:
      data.options.some(isQuality) || ('initialGroup' in data && data.initialGroup === 'Quality'),
    reportsAudio:
      data.options.some((row) => row?.option === 'audio') ||
      ('initialGroup' in data && data.initialGroup === 'Audio'),
    options,
    group: 'initialGroup' in data && typeof data.initialGroup === 'string' ? data.initialGroup : '',
  }
}

export function isTamil(track: VidBoltOption) {
  return (
    /\btamil\b|தமிழ்/i.test(track.label) || /^(ta|tam|ta[-_]in|tamil)$/i.test(String(track.value))
  )
}

export function preferredTrack(tracks: VidBoltOption[]) {
  return (
    tracks.find(isTamil) ??
    tracks.find((track) => track.original || /\boriginal\b/i.test(track.label)) ??
    tracks.find((track) => track.selected) ??
    tracks[0]
  )
}
