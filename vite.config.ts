import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function glslRawPlugin(): Plugin {
  return {
    name: 'glsl-raw-loader',
    transform(code, id) {
      if (id.endsWith('.glsl')) {
        return {
          code: `export default ${JSON.stringify(code)};`,
          map: null,
        };
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [
    glslRawPlugin(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'pwa-icon.svg'],
      manifest: {
        name: 'LumaGrade Studio',
        short_name: 'LumaGrade',
        description: 'Studio color grading foto lanskap WebGL2 local-first & universal LUT importer',
        theme_color: '#11141A',
        background_color: '#090B0E',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          {
            src: 'pwa-icon.svg',
            sizes: '192x192 512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/luts\/.*\.cube$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'lumagrade-catalog-luts',
              expiration: {
                maxEntries: 32,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
  ],
});
