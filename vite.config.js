import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works at any sub-path, e.g. https://username.github.io/anchor/
  build: { outDir: 'dist' },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
