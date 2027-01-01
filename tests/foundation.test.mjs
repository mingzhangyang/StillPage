import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, access, stat } from 'node:fs/promises';
import { initialPreview, reducePreview } from '../dist/web/js/app/preview-state.js';
import { isSceneId, sceneIds, scenes } from '../dist/web/js/scenes/catalog.js';
import { isLightMode } from '../dist/web/js/design/theme.js';

test('scene and light choices are independent and immutable', () => {
  const beach = reducePreview(initialPreview, { type: 'scene', value: 'seaside' });
  const night = reducePreview(beach, { type: 'light', value: 'night' });
  assert.deepEqual(night, { scene: 'seaside', light: 'night' });
  assert.deepEqual(initialPreview, { scene: 'library', light: 'day' });
  assert.strictEqual(reducePreview(night, { type: 'light', value: 'night' }), night);
});
test('catalog and theme guards reject unknown input', () => {
  assert.deepEqual(Object.keys(scenes), [...sceneIds]);
  assert.equal(isSceneId('seaside'), true);
  assert.equal(isSceneId('constructor'), false);
  assert.equal(isLightMode('night'), true);
  assert.equal(isLightMode('dawn'), false);
});
test('the atelier build is complete', async () => {
  const content = await readFile('dist/web/index.html', 'utf8');
  assert.ok(content.includes('./js/platform/web/main.js'));
  assert.ok(!content.includes('__ENTRY__'));
  for (const file of ['js/platform/web/main.js', 'styles/tokens.css', 'styles/lab.css', 'mark.svg']) await access(`dist/web/${file}`);
});
test('the extension is self-contained and requires no permissions', async () => {
  const manifest = JSON.parse(await readFile('dist/extension/manifest.json', 'utf8'));
  const { version } = JSON.parse(await readFile('package.json', 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, version);
  assert.equal(manifest.permissions, undefined);
  assert.equal(manifest.host_permissions, undefined);
  for (const icon of Object.values(manifest.icons)) await access(`dist/extension/${icon}`);
  const html = await readFile(`dist/extension/${manifest.chrome_url_overrides.newtab}`, 'utf8');
  const links = [...html.matchAll(/(?:src|href)="([^"]*)"/g)].map(m => m[1]).filter(url => !url.startsWith('data:'));
  assert.ok(links.length >= 2);
  for (const url of links) {
    assert.ok(url.startsWith('./'), url);
    await access(`dist/extension/${url}`);
  }
  assert.ok(!/<script(?![^>]*\ssrc=)/.test(html), 'inline scripts are blocked in extensions');
});
test('what the places are made of can be kept by browsers as well, and is at hand in the extension', async () => {
  const kept = await readdir('dist/app/assets'), scripts = await Promise.all(kept.filter(f => f.endsWith('.js')).map(f => readFile(`dist/app/assets/${f}`, 'utf8')));
  for (const place of ['room', 'shore', 'woods', 'summit']) {
    await assert.rejects(access(`dist/app/${place}`), 'nothing is there twice');
    for (const file of await readdir(`public/${place}`)) {
      const [, name, ext] = file.match(/^(.*)(\.\w+)$/), called = kept.filter(f => f.startsWith(`${place}-${name}-`) && f.length === `${place}-${name}-12345678${ext}`.length && f.endsWith(ext));
      const original = await readFile(`public/${place}/${file}`);
      const same = (await Promise.all(called.map(async f => [f, (await readFile(`dist/app/assets/${f}`)).equals(original)]))).filter(([, is]) => is);
      assert.equal(same.length, 1, `${place}/${file}`);
      assert.ok(scripts.some(js => js.includes(`assets/${same[0][0]}`)), `the page knows where ${place}/${file} is`);
      assert.ok((await readFile(`dist/extension/${place}/${file}`)).equals(original));
    }
  }
});
test('from the page one gets to the sources of the texts and their licence', async () => {
  for (const out of ['dist/app', 'dist/extension']) {
    const html = await readFile(`${out}/index.html`, 'utf8');
    // Once in the panel, once on the plain page that stands in for the room.
    assert.equal([...html.matchAll(/<a class="sources" href="\.\/books\/README\.txt" target="_blank" rel="noopener"(?: data-t="sources")?>/g)].length, 2, out);
    const sources = await readFile(`${out}/books/README.txt`, 'utf8');
    // The mark in front tells browsers it is UTF-8; without it, Chrome garbles the Chinese in an extension.
    assert.ok(sources.startsWith('\ufeff'));
    assert.ok(sources.includes('https://creativecommons.org/licenses/by-sa/4.0/'));
    for (const [, url] of (await readFile('src/library.ts', 'utf8')).matchAll(/source: '(https:[^']+)'/g)) assert.ok(sources.includes(url), url);
  }
});
test('the website can be served by Cloudflare as it is, under the policy of the extension plus visit statistics', async () => {
  const config = JSON.parse((await readFile('wrangler.jsonc', 'utf8')).replace(/^\s*\/\/.*$/gm, ''));
  assert.equal(config.main, undefined);
  assert.deepEqual(config.routes, [{ pattern: 'page.orangely.xyz', custom_domain: true }]);
  // Without it, `wrangler preview` fails for every branch but main.
  assert.deepEqual(config.previews, {});
  assert.equal(config.assets.directory, './dist/app');
  assert.equal(config.assets.not_found_handling, 'none');
  await access(`${config.assets.directory}/index.html`);
  const files = (await readdir(config.assets.directory, { recursive: true, withFileTypes: true })).filter(f => f.isFile());
  assert.ok(files.length < 20_000);
  for (const f of files) assert.ok((await stat(`${f.parentPath}/${f.name}`)).size < 25 * 1024 ** 2, f.name);
  const rules = (await readFile('dist/app/_headers', 'utf8')).split(/\n(?=\/)/);
  const manifest = JSON.parse(await readFile('dist/extension/manifest.json', 'utf8'));
  const policy = manifest.content_security_policy.extension_pages;
  assert.ok(!policy.includes('cloudflareinsights'), 'Chrome refuses an extension that runs remote scripts');
  const website = policy.replace('script-src ', 'script-src https://static.cloudflareinsights.com ');
  assert.notEqual(website, policy);
  assert.ok(rules[0].startsWith('/*\n') && rules[0].includes(`  Content-Security-Policy: ${website}\n`));
  assert.match(rules[1], /^\/assets\/\*\n {2}! Cache-Control\n {2}Cache-Control: .*immutable\n$/);
  for (const name of await readdir('dist/app/assets')) assert.match(name, /-[\w-]{8}\.\w+$/, 'kept for a year, so its name has to change with it');
  // Chrome does not load an extension with such a file in it, except for the translations it asks for.
  assert.deepEqual((await readdir('dist/extension', { recursive: true })).filter(f => /(^|\/)_/.test(f) && !/^_locales(\/|$)/.test(f)), []);
});
test('the extension is named and described in the language of the browser', async () => {
  const manifest = JSON.parse(await readFile('dist/extension/manifest.json', 'utf8'));
  const locales = await readdir('dist/extension/_locales');
  assert.deepEqual(locales.sort(), ['en', 'zh_CN', 'zh_TW']);
  assert.ok(locales.includes(manifest.default_locale));
  const wanted = [...JSON.stringify(manifest).matchAll(/__MSG_(\w+?)__/g)].map(m => m[1]);
  assert.deepEqual(wanted.sort(), ['description', 'name']);
  for (const locale of locales) {
    const messages = JSON.parse(await readFile(`dist/extension/_locales/${locale}/messages.json`, 'utf8'));
    for (const key of wanted) assert.ok(messages[key]?.message, `${locale} ${key}`);
    // What Chrome allows.
    assert.ok([...messages.name.message].length <= 75 && [...messages.description.message].length <= 132, locale);
    if (locale === 'en') assert.doesNotMatch(Object.values(messages).map(m => m.message).join(), /\p{Script=Han}/u);
  }
});
function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
}
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
test('all four visual palettes meet text contrast targets', async () => {
  const css = await readFile('static/styles/tokens.css', 'utf8');
  const parse = selector => {
    const start = css.indexOf(selector + ' {');
    assert.notEqual(start, -1, selector);
    return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/--([\w-]+): (#[\da-f]{6})\b/gi)].map(m => [m[1], m[2]]));
  };
  const base = { ...parse(':root'), ...parse('#style-lab') };
  const sea = { ...base, ...parse('#style-lab[data-scene="seaside"]') };
  const themes = [base, { ...base, ...parse('#style-lab[data-scene="library"][data-light="night"]') }, sea, { ...sea, ...parse('#style-lab[data-scene="seaside"][data-light="night"]') }];
  for (const theme of themes) for (const [fg, bg] of [['ui-ink', 'space-color'], ['ui-ink', 'surface'], ['muted', 'space-color'], ['muted', 'surface'], ['ink', 'paper'], ['paper-muted', 'paper'], ['on-accent', 'accent']]) assert.ok(contrast(theme[fg], theme[bg]) >= 4.5, `${fg} / ${bg}`);
});
