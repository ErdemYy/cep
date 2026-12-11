/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }

/**
 * iOS "Ana Ekrana Ekle" ikonunu index.html içine data URI olarak gömer.
 * Safari ikon için ayrı bir istek yapmak zorunda kalmaz (yönlendirme, önbellek veya SW kaynaklı sorunlar ortadan kalkar).
 * Kaynak: public/apple-touch-icon-180.png — 180×180, opak 24-bit RGB, köşeler yuvarlatılmamış.
 */
function touchIconDataUri(): Plugin {
  return {
    name: 'cep-touch-icon-data-uri',
    transformIndexHtml(html) {
      const b64 = readFileSync('./public/apple-touch-icon-180.png').toString('base64')
      if (!html.includes('%TOUCH_ICON_DATA_URI%')) throw new Error('index.html içinde %TOUCH_ICON_DATA_URI% yer tutucusu yok')
      return html.replace('%TOUCH_ICON_DATA_URI%', `data:image/png;base64,${b64}`)
    },
  }
}

export default defineConfig({
  plugins: [react(), touchIconDataUri()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 700,
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/unit/setup.ts'],
  },
})
