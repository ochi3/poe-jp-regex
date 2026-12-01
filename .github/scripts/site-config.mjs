import fs from 'node:fs';
import path from 'node:path';

export function readSiteConfig(root) {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'data/site-config.json'), 'utf8'));
  if (config.schemaVersion !== 1) throw Error('Unsupported site configuration');
  for (const game of ['poe1', 'poe2']) {
    const value = config.games?.[game];
    if (!value || typeof value.league !== 'string' || !value.league.trim() || value.league !== value.league.trim() ||
        typeof value.version !== 'string' || !value.version.trim() || typeof value.versionNote !== 'string') throw Error('Invalid game settings: ' + game);
    for (const field of ['previousLeagues', 'leaguePrefixes', 'permanentLeagues']) {
      if (!Array.isArray(value[field]) || !value[field].every(item => typeof item === 'string') || new Set(value[field]).size !== value[field].length) throw Error('Invalid ' + field + ': ' + game);
    }
    if (!value.leaguePrefixes.includes('') || value.previousLeagues.includes(value.league)) throw Error('Invalid league migration settings: ' + game);
  }
  return config;
}

export const configDeclaration = config => 'const siteConfig = ' + JSON.stringify(config) + ';\n';
const escape = text => text.replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));

export function renderSiteConfigHtml(html, settings) {
  const newline = html.includes('\r\n') ? '\r\n' : '\n';
  const select = /(<select\b[^>]*\bid=["']leagueSelect["'][^>]*>)[\s\S]*?(<\/select>)/;
  const version = /(<span\b[^>]*\bdata-game-version(?:=["'][^"']*["'])?[^>]*>)[^<]*(<\/span>)/;
  if (!select.test(html) || !version.test(html)) throw Error('Missing league or version configuration target in HTML');
  const leagues = [...settings.leaguePrefixes.map(prefix => prefix + settings.league), ...settings.permanentLeagues];
  const options = leagues.map(league => `                    <option value="${escape(league)}">${escape(league)}</option>`);
  options.push('                    <option value="__custom__">その他（手入力）</option>');
  return html.replace(select, (_, open, close) => open + newline + options.join(newline) + newline + '                ' + close)
    .replace(version, (_, open, close) => open + escape(settings.version) + close);
}

export function syncSiteConfigHtml(root, config) {
  for (const game of ['poe1', 'poe2']) {
    const file = path.join(root, game + '.html');
    const previous = fs.readFileSync(file, 'utf8');
    const next = renderSiteConfigHtml(previous, config.games[game]);
    if (next !== previous) fs.writeFileSync(file, next);
  }
}
