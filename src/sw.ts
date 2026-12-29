/// <reference lib="webworker" />
// Keeps the app's own files, Quran Lab's loader and the recitations that were played, so that all of them open
// without a connection. The text and the model are kept by the page (src/lib/offline.ts).
import { clientsClaim } from 'workbox-core'
import { ExpirationPlugin } from 'workbox-expiration'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { createPartialResponse } from 'workbox-range-requests'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { CacheFirst, NetworkFirst } from 'workbox-strategies'

declare const self: ServiceWorkerGlobalScope

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))
// The cache that earlier versions kept the text in.
self.addEventListener('activate', (e) => e.waitUntil(caches.delete('quran-api')))

// Fresh while online, so that the loader stays in step with Quran Lab's frame. The SDK turns to its next host
// after 4 s, so the kept one answers before that.
registerRoute(
  ({ url }) => url.pathname === '/4/loader.js',
  new NetworkFirst({ cacheName: 'quranlab-loader', networkTimeoutSeconds: 3 }),
)

// A player asks for parts of a file, and only whole files can be kept: fetch it whole, then hand out the part.
const recitations = new CacheFirst({
  cacheName: 'suara-qari',
  plugins: [new ExpirationPlugin({ maxEntries: 1000, purgeOnQuotaError: true })],
})
registerRoute(
  ({ url }) => url.origin === 'https://everyayah.com',
  async ({ request, event }) => {
    // First the files the user downloaded (src/lib/audio.ts), which stay until the user removes them. The page fetches
    // those with cache: 'no-store' and keeps them itself.
    if (request.cache === 'no-store') return fetch(request)
    const downloaded = await (await caches.open('suara-unduhan')).match(request.url)
    const whole = downloaded ?? await recitations.handle({ event, request: new Request(request.url, { mode: 'cors', credentials: 'omit' }) })
    return request.headers.has('range') && whole.status === 200 ? createPartialResponse(request, whole) : whole
  },
)
