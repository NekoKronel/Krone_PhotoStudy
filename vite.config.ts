import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' で任意のパス（GitHub Pages等）に静的配置できる
export default defineConfig({
  base: './',
  plugins: [react()],
  // 教材データ（文章）を本体に含むため本体チャンクは大きめ。ゲームは遅延読み込み済み
  build: { chunkSizeWarningLimit: 900 },
})
