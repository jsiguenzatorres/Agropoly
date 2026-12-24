import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['widget-bfa.png', 'logo-bfa.png', 'apple-touch-icon.png', 'favicon.svg'],
      manifest: {
        id:               '/',
        scope:            '/',
        categories:       ['games', 'education', 'finance'],
        name:             'AGROPOLY BFA',
        short_name:       'AGROPOLY',
        description:      'El juego de mesa del Banco de Fomento Agropecuario de El Salvador',
        theme_color:      '#0D2B14',
        background_color: '#060E08',
        display:          'standalone',
        orientation:      'any',
        start_url:        '/',
        lang:             'es-SV',
        icons: [
          { src: '/pwa-192.png',          sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512.png',          sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache app shell + Three.js (large bundle worth caching)
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff,woff2,hdr}'],
        // The /game chunk is ~2.2 MB (default limit is 2 MiB): without this the
        // build fails and the game would not be playable offline.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // Don't try to cache the WebSocket / Colyseus endpoints
        navigateFallbackDenylist: [/^\/colyseus/, /^\/api/, /^\/voices\//],
        runtimeCaching: [
          // Voces grabadas de las mascotas (opcionales, ≤400 KB): se guardan al jugar y quedan offline.
          {
            urlPattern: ({ url }) => url.pathname === '/voices/manifest.json',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'agropoly-voices-manifest', cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && url.pathname.startsWith('/voices/') && !url.pathname.endsWith('manifest.json'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'agropoly-voices',
              rangeRequests: true,
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
          // Historias del Campo: show the last downloaded version when offline.
          {
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && /\/api\/historias(\/|$)/.test(url.pathname) && !url.pathname.includes('/admin'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'agropoly-historias',
              networkTimeoutSeconds: 4,
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-stylesheets' },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  optimizeDeps: {
    include: ['three', '@react-three/fiber', '@react-three/drei'],
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three', '@react-three/fiber', '@react-three/drei'],
          'motion-vendor': ['framer-motion', 'gsap'],
          'audio-vendor': ['howler', 'tone'],
        },
      },
    },
  },
})
