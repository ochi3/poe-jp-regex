/** Expand only finite alternatives. Do not guess the meaning of arbitrary regex. */
function expandVendorAlternatives(expression: string): string[] {
  let index = 0, depth = 0;
  const unique = (values: string[]) => {
    const result = [...new Set(values)];
    if (result.length > 512) throw new Error('候補が多すぎるため、この表現は未対応です');
    return result;
  };
  const sequence = (): string[] => {
    let values = [''];
    while (index < expression.length && !['|', ')'].includes(expression[index])) {
      const char = expression[index++];
      let next: string[];
      if (char === '(') {
        if (++depth > 16) throw new Error('括弧が深すぎます');
        if (expression.slice(index, index + 2) === '?:') index += 2;
        next = alternatives();
        if (expression[index++] !== ')') throw new Error('括弧が対応していません');
        depth--;
      } else if (char === '[') {
        next = [];
        while (index < expression.length && expression[index] !== ']') {
          const start = expression[index++];
          if (['^', '\\', '['].includes(start)) throw new Error('この文字クラスは未対応です');
          if (expression[index] === '-' && expression[index + 1] !== ']') {
            index++; const end = expression[index++];
            if (!end || end.charCodeAt(0) < start.charCodeAt(0) || end.charCodeAt(0) - start.charCodeAt(0) > 64) throw new Error('文字範囲が未対応です');
            for (let n = start.charCodeAt(0); n <= end.charCodeAt(0); n++) next.push(String.fromCharCode(n));
          } else next.push(start);
        }
        if (expression[index++] !== ']' || !next.length) throw new Error('文字クラスが対応していません');
      } else {
        if ('\\.*+?^${}'.includes(char)) throw new Error('この繰り返し・特殊表現は未対応です');
        next = [char];
      }
      if (values.length * next.length > 512) throw new Error('候補が多すぎます');
      values = unique(values.flatMap(value => next.map(part => value + part)));
    }
    return values;
  };
  const alternatives = (): string[] => {
    let values = sequence();
    while (expression[index] === '|') {index++; values = unique([...values, ...sequence()]);}
    return values;
  };
  const result = alternatives();
  if (index !== expression.length || result.some(value => !value)) throw new Error('この選択式は未対応です');
  return result;
}

function isWholeVendorGroup(pattern: string): boolean {
  if (!pattern.startsWith('(') || !pattern.endsWith(')') || (pattern.startsWith('(?') && !pattern.startsWith('(?:'))) return false;
  let depth = 0, escaped = false, inClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (escaped) {escaped = false; continue;}
    if (char === '\\') {escaped = true; continue;}
    if (char === '[') inClass = true;
    if (char === ']') inClass = false;
    if (inClass) continue;
    if (char === '(') depth++;
    if (char === ')' && --depth === 0) return i === pattern.length - 1;
  }
  return false;
}

function translatePoe2VendorSearch(input: string): RegexTranslation {
  const details: RegexTranslationDetail[] = [];
  const unknown = (pattern: string, label = '日本語の変換ルールがありません') => {
    details.push({pattern, label, method: 'PoERe表現', unsupported: true}); return '';
  };
  const fallback = (pattern: string, label = '日本語の変換ルールがありません') => {
    const result = findVendorModFallback(pattern);
    if (result.output) {
      details.push({pattern, label: result.label, method: '装備変換Modデータ'});
      return result.output;
    }
    details.push({pattern, label: `${label}。${result.label}`, method: 'PoERe表現 / Mod照合', unsupported: true}); return '';
  };
  const known = (pattern: string, regex: string, label: string) => {
    details.push({pattern, label, method: 'PoERe表現'}); return regex;
  };
  const fromItems = (pattern: string, ids: string[]) => {
    const items = [...new Set(ids)].map(id => vendorItemMap[id]);
    return known(pattern, [...new Set(items.map(item => getItemRegexPart(item, 'ja')))].join('|'), items.map(item => item.label).join(' / '));
  };
  const classes: Record<string, string> = Object.fromEntries(Object.entries(VENDOR_ENGLISH_WEAPONS)
    .map(([key, value]) => [value, weaponMapping[key].replace(/^: /, '')]));
  Object.assign(classes, {am: 'アミュレット', ri: '指輪', be: 'ベルト'});

  const translate = (raw: string): string => {
    const pattern = raw.trim();
    if (!pattern) return unknown('（空条件）', '空のOR条件は変換できません');
    const alternatives = splitRegexOrBranches(pattern);
    if (alternatives.length > 1) return [...new Set(alternatives.map(translate).filter(Boolean))].join('|');
    if (isWholeVendorGroup(pattern)) {
      const nonCapturing = pattern.startsWith('(?:');
      const value = translate(pattern.slice(nonCapturing ? 3 : 1, -1));
      return value ? `${nonCapturing ? '(?:' : '('}${value})` : '';
    }
    try {
      if (/^(?:m level:|s: level )/.test(pattern)) return unknown(pattern, 'レベル範囲の変換は未対応です');
      if (pattern.startsWith('s: ')) {
        const names: string[] = [];
        for (const token of expandVendorAlternatives(pattern.slice(3))) {
          if (classes[token]) names.push(classes[token]);
          else unknown('s: ' + token, 'この装備クラスは未対応です');
        }
        const unique = [...new Set(names)];
        return unique.length ? known(pattern, ': ' + (unique.length === 1 ? unique[0] : `(${unique.join('|')})`), unique.join(' / ')) : '';
      }
      if (pattern === '\\d+% i.+mov') return known(pattern, '移動ス.*\\d+%増', '移動速度増加（数値指定なし）');
      if (pattern.endsWith('% i.+mov')) {
        const values = expandVendorAlternatives(pattern.slice(0, -'% i.+mov'.length));
        if (!values.every(value => /^\d{1,3}$/.test(value))) return unknown(pattern, '移動速度の数値表現が未対応です');
        return known(pattern, `移動ス.*${values.length === 1 ? values[0] : '(' + values.join('|') + ')'}%増`, '移動速度 ' + values.join(' / ') + '%');
      }
      // Paired game text: "Adds ... Damage to Attacks" / "…ダメージをアタックに追加する".
      if (/^to attacks$/i.test(pattern)) return known(pattern, 'をアタックに', 'アタックへの追加');
      if (pattern.endsWith(' res')) {
        const values = expandVendorAlternatives(pattern.slice(0, -4)), names: string[] = [];
        const namesByToken = {re: '火', ld: '冷気', ng: '雷', os: '混沌'};
        for (const value of values) {
          if (namesByToken[value]) names.push(namesByToken[value]);
          else unknown(value + ' res', 'この耐性表現は未対応です');
        }
        return names.length ? known(pattern, (names.length === 1 ? names[0] : '(' + names.join('|') + ')') + '耐性', names.join(' / ') + '耐性') : '';
      }
      const exact = Object.keys(VENDOR_ENGLISH_REGEX).find(id => VENDOR_ENGLISH_REGEX[id] === pattern);
      if (exact && !pattern.startsWith('o ')) return fromItems(pattern, [exact]);
      for (const rule of VENDOR_ENGLISH_REGEX_MERGE_CONFIG) {
        const prefix = rule.prefixLiteral || '';
        if (!pattern.startsWith(prefix) || !pattern.endsWith(rule.suffix) || rule.suffix === '% i.+mov') continue;
        const middle = pattern.slice(prefix.length, rule.suffix ? -rule.suffix.length : undefined);
        const values = expandVendorAlternatives(middle), ids: string[] = [], extra: string[] = [];
        for (const value of values) {
          const id = Object.keys(rule.items).find(id => rule.items[id] === value);
          if (id) ids.push(id); else extra.push(fallback(prefix + value + rule.suffix));
        }
        return [ids.length ? fromItems(pattern, ids) : '', ...extra].filter(Boolean).join('|');
      }
      if (pattern === 'ph.*da') return fromItems(pattern, ['build_phys_pct', 'build_phys_add', 'build_phys_attack_add']);
      if (pattern.startsWith('\\d ') && pattern.endsWith('.+da')) {
        const values = expandVendorAlternatives(pattern.slice(3, -4)), ids: string[] = [], extra: string[] = [];
        const types = {ph: 'phys', f: 'fire', co: 'cold', l: 'lightning', c: 'cold'};
        for (const value of values) {
          if (types[value]) ids.push('build_' + types[value] + '_add', 'build_' + types[value] + '_attack_add');
          if (!types[value] || value === 'c') extra.push(fallback('\\d ' + (value === 'c' ? 'ch' : value) + '.+da', '未登録のダメージ種類です'));
        }
        return [ids.length ? fromItems(pattern, ids) : '', ...extra].filter(Boolean).join('|');
      }
    } catch (error) {return unknown(pattern, error.message);}
    const missing = {'ell.*ge$': 'スペルダメージ', 'd rari': '発見アイテムのレアリティ増加', '\\d.+mana': '最大マナ', '^\\+.*ills$': '種類を問わないスキルレベル'};
    return fallback(pattern, missing[pattern] ? missing[pattern] + 'の変換ルールは未登録です' : undefined);
  };
  const output: string[] = [];
  try {
    for (const term of tokenizeRegexSearch(input)) {
      const value = translate(term.body);
      const translated = formatTranslatedSearchTerm(term, value);
      if (translated) output.push(translated);
    }
  } catch (error) {details.push({pattern: input, label: error.message, method: '入力確認', unsupported: true}); output.length = 0;}
  return {output: output.join(' '), details};
}

function convertPoe2VendorRegex(): boolean {
  const input = getElement('engRegexInput').value;
  if (getConvertTarget() === 'waystone' && /(?:^|["|(])s: /.test(input)) {
    const option = document.querySelector<HTMLInputElement>('input[name="convertTarget"][value="vendor"]');
    if (option) {option.checked = true; onConvertTargetChange();}
  }
  if (getConvertTarget() !== 'vendor') return false;
  renderRegexTranslation(translatePoe2VendorSearch(input));
  return true;
}
window.convertPoe2VendorRegex = convertPoe2VendorRegex;
