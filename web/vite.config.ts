/// <reference types="vitest" />
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Single source of truth for the displayed version.
const { version: APP_VERSION } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf-8'),
) as { version: string }

// Locked down for the deployed static app. Inline styles are required because
// React writes layout through style attributes; everything else is same-origin.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

/**
 * Injects the CSP meta tag into the production build only. Applying it in dev
 * would block Vite's inline React-refresh preamble.
 */
function injectContentSecurityPolicy(): Plugin {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml() {
      // A meta CSP only governs content that follows it, so it must be the
      // first thing in <head> - not appended after Vite's script/style tags.
      return [{
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: CONTENT_SECURITY_POLICY,
        },
        injectTo: 'head-prepend' as const,
      }]
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/Darwins-Canvas/',
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
  },
  server: {
    port: 5180,
    strictPort: true,
  },
  plugins: [
    react(),
    injectContentSecurityPolicy(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: "Darwin's Canvas",
        short_name: 'Darwin',
        description: 'Draw your own creatures and watch them evolve!',
        theme_color: '#f5f0e8',
        background_color: '#f5f0e8',
        display: 'standalone',
        // Tablet portrait is allowed, so don't force a rotation at install time.
        orientation: 'any',
        icons: [
          {
            src: 'favicon.svg',
            sizes: '192x192',
            type: 'image/svg+xml'
          },
          {
            src: 'favicon.svg',
            sizes: '512x512',
            type: 'image/svg+xml'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/uberkill\.github\.io\/Darwins-Canvas\/audio\/.*/i,
            // Stale-while-revalidate: audio plays instantly from cache but a
            // replaced file is picked up on the next play. CacheFirst pinned
            // old audio for 30 days after a deploy.
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'darwins-canvas-audio',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 Days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
  build: {
    // Avoid Vite's inline modulepreload polyfill: it would violate script-src 'self'.
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        main: 'index.html',
        design: 'design-system.html',
      }
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    globals: true,
    // The balance/soak simulations run 10-15 simulated minutes; 5s is too
    // tight when coverage instrumentation runs many files in parallel.
    testTimeout: 30000,
    exclude: ['node_modules', 'dist', '.idea', '.git', '.cache', 'e2e/**', 'e2e-pwa/**'],
    coverage: {
      provider: 'v8',
      // Count every source file, not just the ones a test happened to import -
      // otherwise whole subsystems (Renderer, useGameLoop, ...) were invisible.
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.*',
        'src/test/**',
        'src/test-setup.ts',
        'src/types/**',
        'src/**/*.d.ts',
      ],
      // Regression floor, set just below the current measured coverage of the
      // WHOLE tree (~55% statements). The old 80% floor only looked green
      // because unimported files were excluded. Raise these as gaps are filled.
      thresholds: {
        statements: 54,
        branches: 52,
        functions: 48,
        lines: 55,
      },
    },
  },
})
