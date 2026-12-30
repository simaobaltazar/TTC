import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const apiUrl = env.VITE_API_URL || 'http://localhost:3000'

  return {
    plugins: [react()],
    server: {
      // O browser pede /api ao Vite e o Vite passa o pedido à API.
      // Assim não é preciso CORS no backend.
      proxy: {
        '/api': apiUrl,
        '/ws': { target: apiUrl, ws: true }, // WebSocket
      },
    },
  }
})
