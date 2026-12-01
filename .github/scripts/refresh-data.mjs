import fs from 'node:fs';
import path from 'node:path';
import {validateData} from './validate-data.mjs';
import {refreshDataStatus} from './data-status.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/manifest.json'), 'utf8'));
const bundle = manifest.poe1.map(({path: file, variable}) => {
  if (!/^[a-zA-Z_$][\w$]*$/.test(variable)) throw Error('Invalid variable: ' + variable);
  const data = validateData(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')), variable, file);
  return `const ${variable} = ${JSON.stringify(data)};`;
}).join('\n') + '\n';
fs.writeFileSync(path.join(root, 'assets/js/data-poe1.js'), bundle);
refreshDataStatus(root);
console.log('Price bundle and data status updated');
