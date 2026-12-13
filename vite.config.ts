import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the site from /sword-ascendant/; the Cloudflare build (game.hizilo.com) sets VITE_BASE=/
export default defineConfig({
  base: process.env.VITE_BASE || '/sword-ascendant/',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Sword Ascendant 御剑登仙',
        short_name: 'Sword Ascendant',
        description: '像素风修仙割草游戏',
        lang: 'zh-CN',
        display: 'fullscreen',
        orientation: 'any',
        background_color: '#0e1220',
        theme_color: '#0e1220',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 }
    })
  ]
});
