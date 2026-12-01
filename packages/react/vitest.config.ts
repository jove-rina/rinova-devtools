import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@rinova/devtools': fileURLToPath(new URL('../core/src/index.ts', import.meta.url))
    }
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
    setupFiles: ['./test/setup.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/env.d.ts', 'src/**/*.d.ts'],
      thresholds: {
        statements: 80,
        branches: 55,
        functions: 70,
        lines: 80
      }
    }
  }
})
