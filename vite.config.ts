import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Adds the manifest, versioned from package.json, and the icons it names. */
function extensionPackage(): Plugin {
  return {
    name: 'extension-package',
    generateBundle() {
      const read = (path: string) => readFileSync(new URL(path, import.meta.url));
      const manifest = JSON.parse(read('extension/manifest.json').toString());
      manifest.version = JSON.parse(read('package.json').toString()).version;
      this.emitFile({ type: 'asset', fileName: 'manifest.json', source: JSON.stringify(manifest, null, 2) });
      for (const icon of Object.values<string>(manifest.icons)) {
        this.emitFile({ type: 'asset', fileName: icon, source: read(`extension/${icon}`) });
      }
    },
  };
}

// The website and the new tab extension are the same page. dist/web belongs to
// the design atelier (scripts/build.mjs).
export default defineConfig(({ mode }) => ({
  build: { outDir: mode === 'extension' ? 'dist/extension' : 'dist/app' },
  plugins: mode === 'extension' ? [extensionPackage()] : [],
}));
