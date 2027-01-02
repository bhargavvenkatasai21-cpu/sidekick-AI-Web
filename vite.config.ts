import { fileURLToPath } from 'node:url'
import type { Server } from 'node:http'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin, type ProxyOptions } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * Limits what the finished website may load, so an injected script cannot run or send a login elsewhere.
 * While developing, Vite needs its own inline scripts, so the rule is only added to the build.
 */
function contentRules(api: string): Plugin {
  const rules = [
    "default-src 'self'", `connect-src 'self' ${api}`.trim(), "img-src 'self' data: blob:", "media-src 'self' blob:", "font-src 'self' data:",
    "object-src 'none'", "base-uri 'none'", "form-action 'self'",
  ].join('; ')
  return {
    name: 'content-rules', apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: rules }, injectTo: 'head-prepend' }],
  }
}

/** Node stops any request after 5 minutes, which would cut off a big file going to another laptop. */
const longFiles: Plugin = {
  name: 'long-files',
  configureServer: (s) => { if (s.httpServer) (s.httpServer as Server).requestTimeout = 0 },
  configurePreviewServer: (s) => { (s.httpServer as Server).requestTimeout = 0 },
}

/** The backend that the website uses. The app has the same address in mobile/eas.json. */
const BACKEND = 'https://z2k8fn26-2102.inc1.devtunnels.ms'

/** When one side of a request disappears, the proxy leaves the other side waiting. A stopped file has to end on both laptops. */
const passOn: ProxyOptions['configure'] = (proxy) => {
  proxy.on('proxyReq', (onward, req, res) => {
    // The backend has another address than this page, and refuses logins and saves from other sites. Only this page's own requests pass as its own.
    if (req.headers.origin && URL.parse(req.headers.origin)?.host === req.headers.host) onward.removeHeader('origin')
    req.on('close', () => { if (!req.complete) onward.destroy() })
    res.on('close', () => { if (!res.writableFinished) onward.destroy() })
  })
  proxy.on('proxyRes', (answer, _req, res) => { answer.on('close', () => { if (!answer.complete) res.destroy() }) })
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), longFiles, tailwindcss(), contentRules(loadEnv(mode, process.cwd()).VITE_API_URL ?? '')],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: { '/api': { target: BACKEND, changeOrigin: true, configure: passOn } } },
  test: { environment: 'jsdom', testTimeout: 20_000, setupFiles: './src/test/setup.ts', unstubGlobals: true, restoreMocks: true },
}))
