'use client'
import { useSyncExternalStore } from 'react'
import { Item, uid, kinds } from '../lib/model'
type Shelf = 'saved' | 'history'
const event = 'delta-change'
const memory = new Map<string, string>()
function subscribe(cb: () => void) {
  window.addEventListener(event, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(event, cb)
    window.removeEventListener('storage', cb)
  }
}
function read(s: Shelf) {
  try {
    // Read existing libraries after the rename until the next save.
    return (
      memory.get(s) ??
      localStorage.getItem('delta-' + s) ??
      localStorage.getItem('hedone-' + s) ??
      '[]'
    )
  } catch {
    return memory.get(s) || '[]'
  }
}
function parse(value: string): Item[] {
  try {
    return JSON.parse(value).filter((x: Item) => x?.title && kinds.includes(x.kind))
  } catch {
    return []
  }
}
export function useShelf(s: Shelf) {
  return parse(
    useSyncExternalStore(
      subscribe,
      () => read(s),
      () => '[]',
    ),
  )
}
export function record(x: Item, s: Shelf = 'history') {
  const list = parse(read(s)),
    rest = list.filter((y) => uid(y) !== uid(x))
  if (s === 'history' || rest.length === list.length) rest.unshift(x)
  const value = JSON.stringify(s === 'history' ? rest.slice(0, 60) : rest)
  try {
    localStorage.setItem('delta-' + s, value)
    memory.delete(s)
  } catch {
    memory.set(s, value)
    window.alert('Local storage unavailable. Changes will only last on this page.')
  }
  window.dispatchEvent(new Event(event))
}
