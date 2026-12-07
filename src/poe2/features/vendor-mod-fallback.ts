interface VendorModFallback {output?: string; label: string;}

// These are the meanings of PoERe's vendor choices, not translations.
// The Japanese text always comes from the item translator's game-text database.
const VENDOR_MOD_TEMPLATE_CHOICES: Record<string, string[]> = {
  'ell.*ge$': ['{0}% increased Spell Damage'],
  'd rari': ['{0}% increased Rarity of Items found'],
  '\\d.+mana': ['{0} to maximum Mana'],
  '\\d ch.+da': ['Adds {0} to {1} Chaos Damage', 'Adds {0} to {1} Chaos Damage to Attack', 'Adds # to # Chaos Damage to Attacks'],
};

function vendorModTemplateRegex(text: string): string {
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return '^' + text.split(/(\{\d+\}|#)/g)
    .map(part => /^(?:\{\d+\}|#)$/.test(part) ? '[+-]?[\\d.]+' : escape(part)).join('') + '$';
}

function findVendorModFallback(pattern: string): VendorModFallback {
  const rows = window.JpPoe2Utils?.getStatTranslations?.();
  if (!rows) return {label: '装備変換Modデータを読み込めませんでした'};
  if (pattern.length > 200 || /\d/.test(pattern)) return {label: '数値指定・長い条件は自動変換できません。数値条件を保持するルールが必要です'};
  // Avoid expensive nested repetitions and features not used by vendor snippets.
  if (/\\[1-9]|\(\?|\)[*+{]/.test(pattern)) return {label: 'この複雑な表現は装備変換Modデータでの照合に未対応です'};
  let regex: RegExp;
  try {regex = new RegExp(pattern, 'im');} catch {return {label: '正規表現の書式を確認してください'};}
  if (regex.test('')) return {label: '空文字にも一致するため、対応Modを絞り込めません'};
  const templates = VENDOR_MOD_TEMPLATE_CHOICES[pattern];
  const matches = new Map<string, string>();
  for (const row of rows) {
    if (row.refs || !row.en || !/[\u3040-\u30ff\u3400-\u9fff]/.test(row.ja) || /[\r\n]|\\n/.test(row.ja + row.en)) continue;
    const matched = templates ? templates.includes(row.en) : ['1', '10', '123'].some(number => regex.test(row.en.replace(/\{\d+\}|#/g, number)));
    if (!matched) continue;
    // Do not generalize fixed numbers embedded in the text into wildcards.
    const output = vendorModTemplateRegex(row.ja);
    matches.set(output, row.ja);
  }
  if (!matches.size) return {label: '装備変換Modデータにも対応する日本語が見つかりません'};
  const labels = [...matches.values()];
  if (matches.size > 8) return {label: `装備変換Modデータで${matches.size}候補に一致しました。条件を絞ってください。候補例: ${labels.slice(0, 3).join(' / ')}`};
  const output = [...matches.keys()].join('|');
  if (output.length > 500) return {label: `装備変換Modデータに${matches.size}候補ありますが、出力が長いため条件を絞ってください。候補例: ${labels.slice(0, 3).join(' / ')}`};
  return {output, label: labels.join(' / ')};
}
