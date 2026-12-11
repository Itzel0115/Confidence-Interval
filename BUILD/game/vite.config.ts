import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base: './' → 純靜態部署（任意子目錄、file 伺服器皆可相對路徑載入）
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    assetsDir: 'static',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-dom/client'],
          motion: ['framer-motion'],
          // 純 TS 的 Base R 直譯器（零相依），CH1／CH2 共用
          rmini: ['./src/rlab/rmini.ts'],
        },
      },
    },
  },
})
