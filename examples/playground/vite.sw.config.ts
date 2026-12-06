import { defineConfig } from 'vite'

/**
 * 单独构建线上 mock API 的 Service Worker：输出 `dist/sw.js`（iife，自包含）。
 * 主构建先跑，这里 `emptyOutDir: false` 避免清掉 assets。
 */
export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: 'src/sw.ts',
      formats: ['iife'],
      name: 'RinovaPlaygroundMockServiceWorker',
      fileName: () => 'sw.js'
    }
  }
})
