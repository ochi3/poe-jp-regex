import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {checkRelease} from './check-release.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const errors = checkRelease(root);
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/manifest.json'), 'utf8'));
for (const game of ['poe1', 'poe2']) {
  const bundle = fs.readFileSync(path.join(root, `assets/js/data-${game}.js`), 'utf8');
  const context = vm.createContext({});
  vm.runInContext(bundle, context, {timeout: 10000});
  for (const {path: file, variable} of manifest[game]) {
    const actual = vm.runInContext(`JSON.stringify(${variable})`, context);
    const expected = JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')));
    if (actual !== expected) errors.push('Stale data bundle: ' + file);
  }
  const code = fs.readFileSync(path.join(root, `assets/js/${game}.js`), 'utf8');
  new vm.Script(code, {filename: game + '.js'});
  if (/sourceMappingURL=/.test(code)) errors.push('Source map reference: ' + game);
}
if (errors.length) throw Error(errors.join('\n'));
console.log('Public site OK: JSON, Regex, references, JavaScript and data bundles');
