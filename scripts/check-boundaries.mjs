import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

const allowed = {
  // The reading room: src/main.ts brings the books, their pages and the 3D scene together.
  main: ['ambience', 'desk', 'i18n', 'library', 'mood', 'page', 'panel', 'places', 'room', 'shore', 'sound', 'summit', 'turn', 'woods'],
  ambience: [], mood: ['ambience', 'i18n'], sound: ['ambience'],
  // Where the pictures and models are.
  files: [],
  // The language of the interface; whoever puts words before the reader may ask it.
  i18n: [],
  notebooks: [], library: [], lengths: [], places: ['lengths', 'library'], desk: ['i18n', 'library', 'notebooks'],
  page: ['library', 'notebooks', 'places'], turn: ['page', 'places'], panel: ['desk', 'i18n', 'notebooks'], room: ['files', 'i18n', 'room'],
  shore: ['files', 'i18n', 'shore', 'room'],
  woods: ['files', 'i18n', 'woods', 'room'],
  summit: ['files', 'i18n', 'summit', 'room'],
  // The design atelier.
  platform: ['platform', 'app'],
  app: ['app', 'reader', 'scenes', 'design'],
  reader: ['reader'], scenes: ['scenes'], design: ['design'],
};
const externals = { room: ['three'], shore: ['three'], woods: ['three'], summit: ['three'] };
const root = path.resolve('src');
const layerOf = file => path.relative(root, file).split(path.sep)[0].replace(/\.ts$/, '');
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (file.endsWith('.ts')) {
      const layer = layerOf(file);
      if (!Object.hasOwn(allowed, layer)) throw new Error(`Unregistered layer: ${file}`);
      const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true);
      function check(specifier) {
        if (!specifier || !ts.isStringLiteralLike(specifier)) throw new Error(`Non-static import in ${file}`);
        const name = specifier.text;
        if (externals[layer]?.includes(name.split('/')[0])) return;
        const target = layerOf(path.resolve(path.dirname(file), name));
        if (!name.startsWith('.') || !allowed[layer].includes(target)) throw new Error(`Forbidden dependency: ${layer} -> ${name} (${file})`);
      }
      function visit(node) {
        if (ts.isImportDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier)) check(node.moduleSpecifier);
        if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) check(node.arguments[0]);
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
  }
}
await walk(root);
console.log('Module boundaries OK');
