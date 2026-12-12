import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' gera caminhos relativos no build: o mesmo dist funciona na raiz
// (Codespaces/preview) e no subcaminho do GitHub Pages
// (https://mtbraz.github.io/mb-caroussel-studio/), sem precisar trocar
// configuração entre desenvolvimento e publicação.
// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
})
