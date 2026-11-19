import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En desarrollo (npm run dev) las peticiones /api se reenvían al backend.
// En producción FastAPI sirve frontend/dist, así que todo es un solo origen.
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173, allowedHosts: ['.ts.net'], proxy: { '/api': 'http://localhost:8000' } },
})
