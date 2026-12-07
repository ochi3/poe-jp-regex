interface RegexSearchTerm {body: string; quoted: boolean; negated: boolean;}
interface RegexTranslationDetail {pattern: string; label: string; method: string; unsupported?: boolean;}
interface RegexTranslation {output: string; details: RegexTranslationDetail[];}

function tokenizeRegexSearch(input: string): RegexSearchTerm[] {
  const source = input.trim();
  if (!source) return [];
  if (source.length > 4096) throw new Error('入力が長すぎます。条件を分けて変換してください。');
  const terms: RegexSearchTerm[] = [];
  const add = (body: string, quoted: boolean) => {
    const negated = body.startsWith('!');
    terms.push({body: negated ? body.slice(1) : body, quoted, negated});
  };
  if (!source.includes('"')) {add(source, false); return terms;}
  let i = 0;
  while (i < source.length) {
    if (/\s/.test(source[i])) {i++; continue;}
    const quoted = source[i] === '"';
    if (quoted) i++;
    let body = '', escaped = false, closed = !quoted;
    for (; i < source.length; i++) {
      const char = source[i];
      if (escaped) {body += char; escaped = false; continue;}
      if (char === '\\') {body += char; escaped = true; continue;}
      if (quoted && char === '"') {i++; closed = true; break;}
      if (!quoted && /\s/.test(char)) break;
      if (!quoted && char === '"') throw new Error('引用符の区切りを確認してください。');
      body += char;
    }
    if (!closed) throw new Error('閉じていない引用符があります。');
    if (quoted && i < source.length && !/\s/.test(source[i])) throw new Error('条件の間を空白で区切ってください。');
    add(body, quoted);
  }
  return terms;
}

function splitRegexOrBranches(pattern: string): string[] {
  let depth = 0, inClass = false, escaped = false, start = 0;
  const parts: string[] = [];
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (escaped) {escaped = false; continue;}
    if (char === '\\') {escaped = true; continue;}
    if (char === '[' && !inClass) {inClass = true; continue;}
    if (char === ']' && inClass) {inClass = false; continue;}
    if (inClass) continue;
    if (char === '(') {depth++; if (depth > 16) throw new Error('括弧の入れ子が深すぎます。');}
    if (char === ')' && --depth < 0) throw new Error('括弧が対応していません。');
    if (char === '|' && depth === 0) {parts.push(pattern.slice(start, i)); start = i + 1;}
  }
  if (depth || inClass || escaped) throw new Error('括弧・文字クラス・エスケープの終端を確認してください。');
  parts.push(pattern.slice(start));
  return parts;
}

function formatTranslatedSearchTerm(term: RegexSearchTerm, translated: string): string {
  if (!translated) return '';
  return term.quoted || term.negated ? `"${term.negated ? '!' : ''}${translated}"` : translated;
}

function renderRegexTranslation(result: RegexTranslation): void {
  const output = getElement('jpRegexOutput');
  output.textContent = result.output;
  const unmatched = result.details.filter(detail => detail.unsupported);
  output.dataset.partial = String(unmatched.length > 0);
  output.style.borderColor = unmatched.length ? '#FCA5A5' : '';
  const button = document.getElementById('applyConvertedBtn') as HTMLButtonElement;
  if (button) button.disabled = !result.output || unmatched.length > 0;
  const list = getElement('detailsList');
  list.textContent = '';
  const summary = document.createElement('li');
  summary.className = 'regex-conversion-summary';
  summary.textContent = !result.details.length ? 'Regexを入力してください' : unmatched.length
    ? `未対応 ${unmatched.length}件。${result.output ? '出力は変換できた部分のみです。未対応部分を確認してください。' : '変換できる部分がありません。'}`
    : 'すべての条件を変換しました';
  summary.style.color = unmatched.length ? '#FCA5A5' : 'var(--text-secondary)';
  list.appendChild(summary);
  for (const detail of result.details) {
    const item = document.createElement('li');
    item.className = detail.unsupported ? 'regex-unmatched' : 'regex-matched';
    item.textContent = `${detail.unsupported ? '未対応: ' : ''}${detail.pattern} → ${detail.label}（${detail.method}）`;
    if (detail.unsupported) item.style.color = '#FCA5A5';
    list.appendChild(item);
  }
}

function convertMapSearchRegex(): void {
  const input = getElement('engRegexInput').value;
  const details: RegexTranslationDetail[] = [], outputs: string[] = [];
  try {
    const source = getConvertModList();
    for (const term of tokenizeRegexSearch(input)) {
      const translated = new Set<string>();
      for (const raw of splitRegexOrBranches(term.body)) {
        const part = raw.trim();
        if (!part) {details.push({pattern: '（空条件）', label: '空のOR条件は変換できません', method: '入力確認', unsupported: true}); continue;}
        const exact = Object.values(source).find(mod => mod.engRegex === part);
        const matches = exact ? [exact] : findMatchingMods(part);
        const usable = matches.filter(mod => mod.Regex?.trim());
        if (!usable.length) details.push({pattern: part, label: matches.length ? '日本語Regexが未設定です' : '対応するModが見つかりません', method: 'Mod変換', unsupported: true});
        for (const mod of usable) {translated.add(mod.Regex); details.push({pattern: part, label: mod.mod, method: exact ? '完全一致' : 'パターン一致'});}
      }
      const result = formatTranslatedSearchTerm(term, [...translated].join('|'));
      if (result) outputs.push(result);
    }
  } catch (error) {details.push({pattern: input, label: error.message, method: '入力確認', unsupported: true}); outputs.length = 0;}
  renderRegexTranslation({output: outputs.join(' '), details});
}
