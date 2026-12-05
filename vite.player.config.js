// Builds the game player as ONE self-contained script (CSS included).
// The website embeds this exact file into every game it plays or downloads,
// so playing on the site and playing the offline .html behave identically.
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'build-player',
    emptyOutDir: true,
    lib: {
      entry: 'src/player/index.js',
      name: 'AnchorPlayer',
      formats: ['iife'],
      fileName: () => 'player.js',
    },
  },
});
