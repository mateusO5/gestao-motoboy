import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    // Quick Tunnels geram um subdomínio novo a cada execução.
    allowedHosts: ['.trycloudflare.com'],
  },
})