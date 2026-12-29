// Recitations kept on the device on request, so that they play without a connection. The service worker (src/sw.ts)
// looks here before it asks the network.
import { useSyncExternalStore } from 'react'
import sizes from '../data/audio-size.json'
import { AYAT } from './daily'
import { audioUrl } from './quran'

const DOWNLOADS = 'suara-unduhan' // the same name as in src/sw.ts

export const JUZ30 = Array.from({ length: 37 }, (_, i) => 78 + i)
export const ALL = AYAT.map((_, i) => i + 1)

/** Size in MB, or null where the source does not say. */
export function sizeOf(reciter: string, surahs: number[]): number | null {
  const mine = (sizes as Record<string, number[]>)[reciter]
  return mine ? surahs.reduce((n, s) => n + mine[s - 1], 0) / 10 : null
}

const filesOf = (reciter: string, surahs: number[]) =>
  surahs.flatMap((s) => Array.from({ length: AYAT[s - 1] }, (_, a) => audioUrl(reciter, `${s}:${a + 1}`)))

export interface Downloads {
  running: { reciter: string; done: number; total: number } | null
  error: string
  /** Files kept, by reciter. */
  kept: Record<string, Set<string>>
}
let state: Downloads = { running: null, error: '', kept: {} }
let stop = false
const listeners = new Set<() => void>()
const set = (s: Partial<Downloads>) => {
  state = { ...state, ...s }
  for (const f of listeners) f()
}
export const useDownloads = () =>
  useSyncExternalStore((f) => {
    listeners.add(f)
    return () => listeners.delete(f)
  }, () => state)

export async function look(reciter: string) {
  if (!globalThis.caches) return
  const urls = (await (await caches.open(DOWNLOADS)).keys()).map((r) => r.url).filter((u) => u.includes(`/${reciter}/`))
  set({ kept: { ...state.kept, [reciter]: new Set(urls) } })
}

export const hasAll = (d: Downloads, reciter: string, surahs: number[]) =>
  filesOf(reciter, surahs).every((u) => d.kept[reciter]?.has(u))

export const stopDownload = () => (stop = true)

export async function download(reciter: string, surahs: number[]) {
  if (state.running) return
  if (!globalThis.caches) return set({ error: 'Perangkat ini tidak bisa menyimpan suara.' })
  stop = false
  set({ error: '', running: { reciter, done: 0, total: 0 } })
  // Asks the browser not to clear the files when space runs low.
  await navigator.storage?.persist?.().catch(() => false)
  await look(reciter)
  const cache = await caches.open(DOWNLOADS)
  const files = filesOf(reciter, surahs)
  const todo = files.filter((u) => !state.kept[reciter]?.has(u))
  let done = files.length - todo.length
  let failed = 0
  let full = false
  let next = 0
  set({ running: { reciter, done, total: files.length } })
  const one = async (url: string) => {
    for (let attempt = 0; attempt < 2 && !stop; attempt++) {
      const r = await fetch(url, { mode: 'cors', cache: 'no-store' }).catch(() => null)
      if (!r?.ok) continue
      try {
        await cache.put(url, r)
        return true
      } catch (e) {
        if (e instanceof DOMException && e.name === 'QuotaExceededError') full = stop = true
      }
    }
    return false
  }
  const lane = async () => {
    while (next < todo.length && !stop) {
      if (await one(todo[next++])) set({ running: { reciter, done: ++done, total: files.length } })
      // Without a connection every file fails: stop early instead of trying them all.
      else if (!stop && ++failed >= 8) stop = true
    }
  }
  await Promise.all([lane(), lane(), lane(), lane()])
  await look(reciter)
  set({
    running: null,
    error: full
      ? 'Penyimpanan perangkat penuh. Hapus sebagian suara atau berkas lain, lalu lanjutkan.'
      : failed
        ? 'Sebagian suara belum terunduh. Periksa internet, lalu tekan unduh lagi untuk melanjutkan.'
        : '',
  })
}

export async function removeDownloads(reciter: string) {
  const cache = await caches.open(DOWNLOADS)
  await Promise.all((await cache.keys()).filter((r) => r.url.includes(`/${reciter}/`)).map((r) => cache.delete(r)))
  await look(reciter)
}
