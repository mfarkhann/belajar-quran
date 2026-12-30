// What this device knows about the child. It is kept here first, so everything works without a connection; with a
// family code it is also brought together with the other phones (src/lib/cloud.ts).
import { useSyncExternalStore } from 'react'
import { dateKey, merge, newKid, tasksFor } from './daily'
import type { Kid, Quiz } from './daily'

const KEY = 'hafalan-anak-v1'

export interface Device {
  role: 'child' | 'parent'
  reciter: string
  /** The family (a hash of its code) and the child in it. */
  family?: string
  kidId?: string
  /** The child whose record this device holds, also after it was disconnected. */
  lastKid?: string
}
export interface Sync {
  state: 'off' | 'connecting' | 'ok' | 'failed'
  error: string
  at: number
}
interface State {
  kid: Kid
  device: Device
  sync: Sync
}

function read(): State {
  const sync: Sync = { state: 'off', error: '', at: 0 }
  const device: Device = { role: 'child', reciter: 'Alafasy_128kbps' }
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<State>
    return { kid: { ...newKid(), ...old.kid }, device: { ...device, ...old.device }, sync }
  } catch {
    return { kid: newKid(), device, sync }
  }
}

let state = read()
const listeners = new Set<() => void>()
let onChange: (() => void) | null = null
/** Called after every change made on this device, to send it on. */
export const setOnChange = (f: (() => void) | null) => (onChange = f)

function set(next: Partial<State>) {
  state = { ...state, ...next }
  try {
    localStorage.setItem(KEY, JSON.stringify({ kid: state.kid, device: state.device }))
  } catch {
    // Storage is full or blocked: this session still works.
  }
  for (const f of listeners) f()
}

export const getState = () => state
export function useStore(): State {
  return useSyncExternalStore((f) => {
    listeners.add(f)
    return () => listeners.delete(f)
  }, getState)
}

export const setDevice = (d: Partial<Device>) => set({ device: { ...state.device, ...d } })
export const setSync = (s: Partial<Sync>) => set({ sync: { ...state.sync, ...s } })
/** What another phone sent. */
export const receive = (kid: Partial<Kid>) => set({ kid: merge(state.kid, kid) })
export const replaceKid = (kid: Kid) => set({ kid })

export function change(f: (kid: Kid) => Partial<Kid>) {
  set({ kid: { ...state.kid, ...f(state.kid) } })
  onChange?.()
}

/** Today's tasks are written down when the child opens them, so that they stay the same all day. */
export function beginDay() {
  const today = dateKey()
  const day = state.kid.days[today]
  const tasks = tasksFor(state.kid, today, Date.now())
  if (tasks !== day?.tasks) change((k) => ({ days: { ...k.days, [today]: { ...day, tasks } } }))
}

export function recordListened(key: string) {
  const today = dateKey()
  const day = state.kid.days[today]
  if (!day?.listened?.[key]) change((k) => ({ days: { ...k.days, [today]: { ...day, listened: { ...day?.listened, [key]: 1 } } } }))
}

/** An ayah was read and checked; `marks` is how many of its words were marked. */
export function recordRead(key: string, marks: number) {
  const today = dateKey()
  change((k) => {
    const day = k.days[today]
    const old = k.ayat[key]
    return {
      days: { ...k.days, [today]: { ...day, read: { ...day?.read, [key]: 1 } } },
      ayat: { ...k.ayat, [key]: { t: Date.now(), times: (old?.times ?? 0) + 1, marked: (old?.marked ?? 0) + (marks ? 1 : 0), last: marks } },
    }
  })
}

export function recordQuiz(id: string, quiz: Quiz) {
  const today = dateKey()
  change((k) => ({ days: { ...k.days, [today]: { ...k.days[today], quiz: { ...k.days[today]?.quiz, [id]: quiz } } } }))
}

/** The tajwid rules that today's lesson shows. */
export function recordLesson(rules: string[]) {
  const today = dateKey()
  change((k) => ({ days: { ...k.days, [today]: { ...k.days[today], lesson: rules } } }))
}

/** One of them was read. */
export function recordRule(rule: string) {
  const today = dateKey()
  const read = state.kid.days[today]?.tajwid ?? []
  if (!read.includes(rule)) change((k) => ({ days: { ...k.days, [today]: { ...k.days[today], tajwid: [...read, rule] } } }))
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
