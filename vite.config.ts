import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/belajar-quran/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Hafalan Quran',
        short_name: 'Hafalan',
        lang: 'id',
        display: 'standalone',
        background_color: '#fdf8ee',
        start_url: '/belajar-quran/',
        scope: '/belajar-quran/',
        theme_color: '#1f7a5c',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\.quran\.com\/.*/,
            handler: 'CacheFirst',
            options: { cacheName: 'quran-api', expiration: { maxEntries: 400 } },
          },
        ],
      },
    }),
  ],
})
