import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'src/hooks/**/*.{ts,tsx}',
        'src/services/**/*.ts',
        'src/utils/**/*.ts',
        'src/components/ErrorBoundary.tsx',
      ],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
      thresholds: {
        statements: 80,
        branches: 58,
        functions: 75,
        lines: 80,
      },
    },
  },
});
