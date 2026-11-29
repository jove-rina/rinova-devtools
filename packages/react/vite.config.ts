import { defineConfig } from 'vite'

export default defineConfig({
  // TSX 由 tsconfig 的 jsx: react-jsx 决定，走 automatic runtime
  build: {
    lib: {
      entry: 'src/index.tsx',
      formats: ['es'],
      fileName: () => 'index.js'
    },
    sourcemap: true,
    target: 'chrome111',
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime', '@rinova/devtools']
    }
  }
})
