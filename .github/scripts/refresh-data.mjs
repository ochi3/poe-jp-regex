import fs from 'node:fs';
import path from 'node:path';
import {validateData} from './validate-data.mjs';
import {refreshDataStatus} from './data-status.mjs';
import {readSiteConfig, configDeclaration} from './site-config.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/manifest.json'), 'utf8'));
const config = readSiteConfig(root);
for (const game of ['poe1', 'poe2']) {
  const bundle = configDeclaration(config) + manifest[game].map(({path: file, variable}) => {
    if (!/^[a-zA-Z_$][\w$]*$/.test(variable)) throw Error('Invalid variable: ' + variable);
    const data = validateData(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')), variable, file);
    return `const ${variable} = ${JSON.stringify(data)};`;
  }).join('\n') + '\n';
  fs.writeFileSync(path.join(root, `assets/js/data-${game}.js`), bundle);
}
refreshDataStatus(root);
console.log('Price bundle and data status updated');
