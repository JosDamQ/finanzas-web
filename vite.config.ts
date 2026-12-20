import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// En desarrollo, /api va al back local (pnpm dev:local en api/).
// En Vercel, vercel.json reescribe /api al back: mismo dominio → la cookie de sesión funciona en Safari.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'Finanzas',
        short_name: 'Finanzas',
        description: 'Presupuesto, tarjetas y gastos.',
        lang: 'es-GT',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#F3F5FA',
        theme_color: '#F3F5FA',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: {
    proxy: { '/api': { target: process.env.API_URL || 'http://localhost:3200', changeOrigin: false } },
  },
})
