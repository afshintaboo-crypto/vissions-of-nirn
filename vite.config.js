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
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        id: '/vissions-of-nirn/',
        name: "Nirn Adventurer's Folio",
        short_name: 'Nirn Folio',
        description: "Elder Scrolls RPG character companion and Dungeon Master sanctum for our Nirn campaign.",
        theme_color: '#0C0D10',
        background_color: '#0C0D10',
        display: 'standalone',
        orientation: 'any',
        start_url: '/vissions-of-nirn/',
        scope: '/vissions-of-nirn/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpg,svg,woff,woff2,json}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  server: { host: true, port: 5173 },
})
