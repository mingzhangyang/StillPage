import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync, rmdirSync } from 'node:fs';
import { join, parse } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const read = (path: string) => readFileSync(new URL(path, import.meta.url));

/**
 * Adds the manifest, versioned from package.json, the icons it names, and its name and
 * description in each language. `_locales` is the one name with `_` that Chrome accepts.
 */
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
      for (const locale of readdirSync(new URL('extension/_locales', import.meta.url))) {
        const fileName = `_locales/${locale}/messages.json`;
        this.emitFile({ type: 'asset', fileName, source: read(`extension/${fileName}`) });
      }
    },
  };
}

/**
 * Adds the headers Cloudflare sends with the website. The page may do there what it may do in the
 * extension, and run one script more: Cloudflare Web Analytics, which Cloudflare adds to the page
 * and which reports to /cdn-cgi/rum on the same site. Only files with a hash in their name can be
 * kept without asking again. This cannot lie in public/: Chrome refuses extensions with a file
 * whose name begins with `_`.
 */
function websiteHeaders(): Plugin {
  return {
    name: 'website-headers',
    generateBundle() {
      const { content_security_policy: policy } = JSON.parse(read('extension/manifest.json').toString());
      this.emitFile({
        type: 'asset', fileName: '_headers',
        source: `/*
  Content-Security-Policy: ${policy.extension_pages.replace('script-src ', 'script-src https://static.cloudflareinsights.com ')}
  X-Content-Type-Options: nosniff
/assets/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
`,
      });
    },
  };
}

/** What the places are made of: folders of public/ whose files the page finds with `file` in src/files.ts. */
const PLACES = ['room', 'shore', 'woods', 'summit'];
/**
 * Moves these files to the scripts in assets/, under names that change with what is in them, so that
 * browsers keep them, too. An extension has all of its files at hand, and needs no such names.
 */
function lastingNames(): Plugin {
  const names = Object.fromEntries(PLACES.flatMap((place) => readdirSync(new URL(`public/${place}`, import.meta.url)).map((file) => {
    const { name, ext } = parse(file);
    const hash = createHash('sha256').update(read(`public/${place}/${file}`)).digest('base64url').slice(0, 8);
    return [`${place}/${file}`, `assets/${place}-${name}-${hash}${ext}`];
  })));
  return {
    name: 'lasting-names',
    apply: 'build',
    config: () => ({ define: { __FILES__: JSON.stringify(names) } }),
    // By now Vite has copied public/.
    writeBundle({ dir }) {
      for (const [from, to] of Object.entries(names)) renameSync(join(dir!, from), join(dir!, to));
      for (const place of PLACES) rmdirSync(join(dir!, place));
    },
  };
}

// The website and the new tab extension are the same page. dist/web belongs to
// the design atelier (scripts/build.mjs).
export default defineConfig(({ mode }) => ({
  build: { outDir: mode === 'extension' ? 'dist/extension' : 'dist/app' },
  plugins: [...(mode === 'extension' ? [extensionPackage()] : [websiteHeaders(), lastingNames()])],
}));
