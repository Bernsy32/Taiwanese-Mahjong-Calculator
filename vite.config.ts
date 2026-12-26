import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://bernsy32.github.io/Taiwanese-Mahjong-Calculator/
  base: '/Taiwanese-Mahjong-Calculator/',
  plugins: [react()],
})
