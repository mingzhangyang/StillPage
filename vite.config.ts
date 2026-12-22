import { defineConfig } from 'vite';

// dist/web and dist/extension belong to the design atelier (scripts/build.mjs).
export default defineConfig({ build: { outDir: 'dist/app' } });
