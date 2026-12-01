import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {validateData} from './validate-data.mjs';
import {refreshDataStatus} from './data-status.mjs';
import {readSiteConfig, configDeclaration, syncSiteConfigHtml} from './site-config.mjs';

export const publicRoot = path.resolve(import.meta.dirname, '../..');

// Produce the expected files in memory. Verification never overwrites a stale bundle.
export function compileSite(root = publicRoot) {
  const expectedVersion = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')).devDependencies.typescript;
  if (ts.version !== expectedVersion) throw Error(`TypeScript ${expectedVersion} is required (found ${ts.version}). Run npm ci --prefix .github/scripts --ignore-scripts.`);
  const config = readSiteConfig(root);
  const programs = ['poe1', 'poe2'].map(game => {
    const configPath = path.join(root, `src/${game}/tsconfig.json`);
    const source = ts.readConfigFile(configPath, ts.sys.readFile);
    if (source.error) throw Error(ts.flattenDiagnosticMessageText(source.error.messageText, '\n'));
    const parsed = ts.parseJsonConfigFileContent(source.config, ts.sys, path.dirname(configPath));
    Object.assign(parsed.options, {
      outFile: path.join(root, `assets/js/${game}.js`),
      sourceMap: false, composite: false, incremental: false,
      declaration: false, tsBuildInfoFile: undefined, newLine: ts.NewLineKind.LineFeed
    });
    return {game, program: ts.createProgram(parsed.fileNames, parsed.options), errors: parsed.errors};
  });
  const diagnostics = programs.flatMap(({program, errors}) => [...errors, ...ts.getPreEmitDiagnostics(program)]);
  if (diagnostics.length) throw Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCanonicalFileName: file => file, getCurrentDirectory: () => root, getNewLine: () => '\n'
  }));

  const outputs = new Map();
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/manifest.json'), 'utf8'));
  for (const {game, program} of programs) {
    const emitted = program.emit(undefined, (file, text) => {
      const relative = path.relative(root, file).replaceAll(path.sep, '/');
      if (relative !== `assets/js/${game}.js`) throw Error('Unexpected compiler output: ' + relative);
      outputs.set(relative, text);
    });
    if (emitted.emitSkipped || !outputs.has(`assets/js/${game}.js`)) throw Error('Emit failed: ' + game);
    const data = manifest[game].map(({path: file, variable}) => {
      if (!/^[a-zA-Z_$][\w$]*$/.test(variable)) throw Error('Invalid data variable: ' + variable);
      const value = validateData(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')), variable, file);
      return `const ${variable} = ${JSON.stringify(value)};`;
    }).join('\n') + '\n';
    outputs.set(`assets/js/data-${game}.js`, configDeclaration(config) + data);
  }
  return {outputs, config};
}

export function buildSite(root = publicRoot) {
  const {outputs, config} = compileSite(root);
  for (const [file, text] of outputs) {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, text);
  }
  refreshDataStatus(root);
  syncSiteConfigHtml(root, config);
  console.log('Built poe1 and poe2');
}

export function checkBuild(root = publicRoot) {
  const {outputs} = compileSite(root);
  const normalize = text => text.replaceAll('\r\n', '\n');
  const stale = [...outputs].filter(([file, text]) => {
    const target = path.join(root, file);
    return !fs.existsSync(target) || normalize(fs.readFileSync(target, 'utf8')) !== normalize(text);
  }).map(([file]) => file);
  if (stale.length) throw Error('公開JSがsrcまたは元データと一致しません。ビルド後のファイルもコミットしてください:\n' + stale.join('\n'));
  console.log('Build check OK: src and data match all four published JavaScript bundles');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.slice(2).some(argument => argument !== '--check')) throw Error('Usage: node build.mjs [--check]');
    if (process.argv.includes('--check')) checkBuild();
    else buildSite();
  } catch (error) {console.error(error.message); process.exitCode = 1;}
}
