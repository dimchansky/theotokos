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
      workbox: {
        cacheId: 'theotokos',
        globPatterns: ['**/*.{html,js,css,woff,woff2,webmanifest,svg,png,jpg}'],
        clientsClaim: true,
        navigateFallback: `${base}index.html`,
        navigateFallbackAllowlist: [/^\/theotokos\//],
      },
    }),
  ],
  build: { assetsInlineLimit: 0 },
})
