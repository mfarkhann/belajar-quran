// Makes the app work without a connection. The service worker (src/sw.ts) keeps the app's own files; this fetches
// the rest once: Quran Lab's loader, the model and its reference, and the text.
import { LOADER_URL } from '@quran-lab/tajweedformer'
import { keepAllText } from './quran'
import { getClient, getModel } from './tajweed'

export const LOADER_CACHE = 'quranlab-loader'
const READY = 'hafalan-offline-v1'

export type OfflineState = { step: 'text'; done: number; total: number } | { step: 'model' | 'ready' | 'failed' }

/** The model as this device has it: opened once, so that the next start needs no connection. */
async function keepModel(): Promise<void> {
  const client = await getClient()
  await client.prefetch()
  const opened = localStorage.getItem(READY) && (await client.storage()).models.length > 0
  if (opened) return
  await (await getModel()).reference?.fetch()
}

async function keepLoader(): Promise<void> {
  // The first page load is not under the service worker yet, so the page puts the loader in its cache itself.
  const cache = await caches.open(LOADER_CACHE)
  if (!(await cache.match(LOADER_URL))) await cache.add(LOADER_URL)
}

export async function prepareOffline(onState: (s: OfflineState) => void): Promise<void> {
  // The model comes first: a recitation may be waiting for it.
  onState({ step: 'model' })
  let failed = false
  const attempt = (p: Promise<unknown>) => p.catch(() => (failed = true))
  await attempt(keepModel())
  // Without a service worker (development, some private windows) the page itself cannot start offline.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !globalThis.caches) return
  await attempt(keepLoader())
  await attempt(keepAllText((done, total) => onState({ step: 'text', done, total })))
  if (!failed) await attempt(navigator.serviceWorker.ready)
  if (failed) return onState({ step: 'failed' })
  localStorage.setItem(READY, '1')
  onState({ step: 'ready' })
}
