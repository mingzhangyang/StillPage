import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

for (const dir of ['.compiled', 'web', 'extension']) await rm(`dist/${dir}`, { recursive: true, force: true });
execFileSync(process.execPath, [fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url)), '-p', 'tsconfig.atelier.json'], { stdio: 'inherit' });
const template = await readFile('static/index.html', 'utf8');
for (const [platform, html] of [['web', 'index.html'], ['extension', 'newtab.html']]) {
  const out = `dist/${platform}`;
  await mkdir(out, { recursive: true });
  await cp('dist/.compiled', `${out}/js`, { recursive: true });
  await cp('static/styles', `${out}/styles`, { recursive: true });
  await cp('static/mark.svg', `${out}/mark.svg`);
  await writeFile(`${out}/${html}`, template.replace('__ENTRY__', `./js/platform/${platform}/main.js`));
}
await cp('extension/manifest.json', 'dist/extension/manifest.json');
await rm('dist/.compiled', { recursive: true });
