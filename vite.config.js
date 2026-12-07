import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Vite builds the app. VitePWA turns it into an installable, offline-capable PWA.
export default defineConfig({
  base: '/vissions-of-nirn/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifestFilename: 'manifest.json',
      includeAssets: ['icons/apple-touch-icon.png', 'art/*.png', 'art/*.jpg'],
      manifest: {
        id: '/vissions-of-nirn/',
        name: "Nirn Adventurer's Folio",
        short_name: 'Nirn Folio',
        description: "Weathered Explorer's Folio - character sheets and DM panel for our Nirn campaign.",
        theme_color: '#1b130d',
        background_color: '#d9c8ab',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/vissions-of-nirn/',
        scope: '/vissions-of-nirn/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpg,woff,woff2,json}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  server: { host: true, port: 5173 },
})
