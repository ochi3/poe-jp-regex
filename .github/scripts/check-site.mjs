import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {checkRelease} from './check-release.mjs';
import {readSiteConfig, renderSiteConfigHtml} from './site-config.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const errors = checkRelease(root);
const config = readSiteConfig(root);
const status = JSON.parse(fs.readFileSync(path.join(root, 'data/status.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/manifest.json'), 'utf8'));
for (const game of ['poe1', 'poe2']) {
  const bundle = fs.readFileSync(path.join(root, `assets/js/data-${game}.js`), 'utf8');
  const context = vm.createContext({});
  vm.runInContext(bundle, context, {timeout: 10000});
  if (vm.runInContext('JSON.stringify(siteConfig)', context) !== JSON.stringify(config)) errors.push('Stale site configuration: ' + game);
  const html = fs.readFileSync(path.join(root, game + '.html'), 'utf8');
  if (html !== renderSiteConfigHtml(html, config.games[game])) errors.push('Stale league/version in HTML: ' + game);
  if (status.games?.[game]?.gameVersion !== config.games[game].version || status.games?.[game]?.versionNote !== config.games[game].versionNote) errors.push('Stale version in status: ' + game);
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
