import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // En GitHub Pages la app vive en /trello-board-uess/. En local (npm run dev) es la raiz.
  base: process.env.GITHUB_ACTIONS ? '/trello-board-uess/' : '/',
})
