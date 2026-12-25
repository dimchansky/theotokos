import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const base = '/theotokos/'
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      base,
      scope: base,
      injectRegister: false,
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      manifest: {
        id: base,
        start_url: base,
        scope: base,
        lang: 'ru',
        name: 'Богородичное правило',
        short_name: 'Правило',
        display: 'standalone',
        theme_color: '#fcf8ef',
        background_color: '#fcf8ef',
        icons: [192, 512].map((size) => ({
          src: `app-${size}.png`,
          sizes: `${size}x${size}`,
          type: 'image/png',
          purpose: 'any maskable',
        })),
      },
      injectManifest: {
        // The largest of the fifteen original JPEGs is 7,414,791 bytes.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        // A revision selects the cache key. Integrity separately verifies the
        // response, including a 200 that was truncated in transit.
        manifestTransforms: [
          async (manifest) => {
            for (const entry of manifest) {
              if (!entry.url.endsWith('.jpg')) continue
              const data = readFileSync(join('public', entry.url))
              entry.integrity = `sha256-${createHash('sha256').update(data).digest('base64')}`
            }
            return { manifest }
          },
        ],
        globPatterns: ['**/*.{html,js,css,woff,woff2,webmanifest,svg,png,jpg}'],
      },
    }),
  ],
  build: { assetsInlineLimit: 0 },
})
