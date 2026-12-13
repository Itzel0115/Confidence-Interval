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
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) return 'react'
          if (id.includes('node_modules/framer-motion')) return 'motion'
          // 純 TS 的 Base R 直譯器（零相依），CH1–CH6 共用
          if (id.includes('/src/rlab/rmini.ts') || id.includes('\\src\\rlab\\rmini.ts')) return 'rmini'
          if (id.includes('/src/chapters/ch3/') || id.includes('\\src\\chapters\\ch3\\')) return 'ch3'
          if (id.includes('/src/chapters/ch4/') || id.includes('\\src\\chapters\\ch4\\')) return 'ch4'
          if (id.includes('/src/chapters/ch5/') || id.includes('\\src\\chapters\\ch5\\')) return 'ch5'
          if (id.includes('/src/chapters/ch6/') || id.includes('\\src\\chapters\\ch6\\')) return 'ch6'
        },
      },
    },
  },
})
