'use client'
import { Bookmark, Check, Star } from 'lucide-react'
import { Item, uid } from '../lib/model'
import { record, useShelf } from './storage'
export function Logo() {
  return (
    <a className="logo" href="/">
      <svg width="38" height="38" viewBox="0 0 40 40" fill="currentColor" aria-hidden>
        <path
          fillRule="evenodd"
          d="M17 5Q20 0 23 5L39 33Q41 37 36 37H4Q-1 37 1 33ZM16 17V31L28 24Z"
        />
      </svg>
      delta
    </a>
  )
}
export function Save({ x }: { x: Item }) {
  const saved = useShelf('saved').some((y) => uid(y) === uid(x))
  const label = (saved ? 'Remove bookmark for ' : 'Bookmark ') + x.title
  return (
    <button
      aria-label={label}
      aria-pressed={saved}
      title={label}
      className={'save icon ' + (saved ? 'saved' : '')}
      onClick={() => record(x, 'saved')}
    >
      {saved ? <Check /> : <Bookmark />}
    </button>
  )
}
export function Metadata({ x }: { x: Item }) {
  return (
    <div className="meta">
      {x.rating && (
        <strong>
          <Star size={16} fill="#ffbf38" color="#ffbf38" /> {x.rating}
        </strong>
      )}
      {[x.year, ...x.sub.split(' • ')].filter(Boolean).map((a) => (
        <span key={a}>{a}</span>
      ))}
    </div>
  )
}

export function AudioBadges({ x, href }: { x: Item; href: string }) {
  const labels = x.audioLabels,
    codes = x.audioCodes
  if (
    x.type !== 'movie' ||
    !labels?.length ||
    !codes ||
    codes.length !== labels.length ||
    !x.audioChecked ||
    Date.now() - x.audioChecked > 300000
  )
    return null
  return (
    <div
      className="audioBadges"
      role="group"
      aria-label={'Available Audio Languages for ' + x.title}
    >
      {labels.slice(0, 2).map((label, i) => (
        <a
          key={codes[i]}
          href={href + '&play=1&audio=' + encodeURIComponent(codes[i])}
          aria-label={'Play ' + x.title + ' in ' + label}
        >
          {label.split(' (')[0]}
        </a>
      ))}
      {labels.length > 2 && (
        <a
          href={href}
          title={labels.slice(2).join(', ')}
          aria-label={'More languages for ' + x.title}
        >
          +{labels.length - 2}
        </a>
      )}
    </div>
  )
}
