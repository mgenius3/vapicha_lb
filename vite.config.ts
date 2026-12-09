import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// The browser stays on this app's address. /api and /auth are forwarded to the API,
// so the sign-in cookie is same-site and is still present when the code is verified.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const API = process.env.API_PROXY_TARGET || env.VITE_API_URL || 'http://127.0.0.1:3001'
  const proxy = {
    '/api': { target: API, changeOrigin: true },
    '/auth': { target: API, changeOrigin: true },
  }
  return {
    plugins: [react()],
    resolve: { dedupe: ['react', 'react-dom', 'react-is'] },
    server: { port: 5174, host: true, proxy },
    preview: {
      port: 4174,
      host: true,
      proxy,
      allowedHosts: ['localhost', 'ib.vapicha.com', 'ib.vapicha.africa'],
    },
  }
})
