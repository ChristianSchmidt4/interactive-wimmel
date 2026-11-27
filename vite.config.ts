import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Deployed unter GitHub Pages auf dem Root-Pfad /wimmel-interactive/
  base: '/wimmel-interactive/',
})
