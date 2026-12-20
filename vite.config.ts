import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths work both at a domain root and under a GitHub Pages sub-path.
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  test: { environment: 'node', include: ['src/tests/**/*.test.ts'], testTimeout: 60000 },
});
