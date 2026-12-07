import { defineConfig } from 'vite';

// Using relative base './' ensures smooth static deployment on both
// Cloudflare Pages and GitHub Pages (including subpath repos).
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
