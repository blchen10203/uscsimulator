import { defineConfig } from 'vite';

export default defineConfig({
  build: { chunkSizeWarningLimit: 800 }, // three.js alone is ~600 kB minified (~160 kB gzip)
  test: { include: ['tests/**/*.test.js'] },
});
