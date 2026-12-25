import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const read = (path: string) => readFileSync(new URL(path, import.meta.url));

/** Adds the manifest, versioned from package.json, and the icons it names. */
function extensionPackage(): Plugin {
  return {
    name: 'extension-package',
    generateBundle() {
      const manifest = JSON.parse(read('extension/manifest.json').toString());
      manifest.version = JSON.parse(read('package.json').toString()).version;
      this.emitFile({ type: 'asset', fileName: 'manifest.json', source: JSON.stringify(manifest, null, 2) });
      for (const icon of Object.values<string>(manifest.icons)) {
        this.emitFile({ type: 'asset', fileName: icon, source: read(`extension/${icon}`) });
      }
    },
  };
}

/**
 * Adds the headers Cloudflare sends with the website. The page may do there what it may do in the
 * extension, and no more. Only files with a hash in their name can be kept without asking again.
 * This cannot lie in public/: Chrome refuses extensions with a file whose name begins with `_`.
 */
function websiteHeaders(): Plugin {
  return {
    name: 'website-headers',
    generateBundle() {
      const { content_security_policy: policy } = JSON.parse(read('extension/manifest.json').toString());
      this.emitFile({
        type: 'asset', fileName: '_headers',
        source: `/*
  Content-Security-Policy: ${policy.extension_pages}
  X-Content-Type-Options: nosniff
/assets/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
`,
      });
    },
  };
}

// The website and the new tab extension are the same page. dist/web belongs to
// the design atelier (scripts/build.mjs).
export default defineConfig(({ mode }) => ({
  build: { outDir: mode === 'extension' ? 'dist/extension' : 'dist/app' },
  plugins: [mode === 'extension' ? extensionPackage() : websiteHeaders()],
}));
