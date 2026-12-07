/** 変換対象のMod一覧を取得（PoE2ではウェイストーン/石板を切替） */
function getConvertModList(): Record<string, ModDefinition> {
  if (typeof window.getPoe2ConvertModList === 'function') {
    return window.getPoe2ConvertModList() || {};
  }
  return typeof ModList !== 'undefined' ? ModList : {};
}

function convertRegex() {
  if (window.convertPoe2VendorRegex?.()) return;
  convertMapSearchRegex();
}

/**
 * 英語パターンに一致するModを検索
 * @param {string} pattern - 検索パターン
 * @returns {Array} - マッチしたModの配列
 */
function findMatchingMods(pattern) {
  const matches = [];
  const sourceList = getConvertModList();
  
  try {
    // パターンを正規表現として扱う
    const regex = new RegExp(pattern, 'i'); // 大文字小文字を区別しない
    
    for (const [key, value] of Object.entries(sourceList)) {
      // engRegexとengModの両方でマッチングを試みる
      if (regex.test(value.engRegex || '') || regex.test(value.engMod || '')) {
        matches.push(value);
      }
    }
  } catch (e) {
    // 正規表現として無効な場合は、部分一致で検索
    console.warn(`正規表現エラー: ${e.message}. 部分一致で検索します。`);
    
    const lowerPattern = pattern.toLowerCase();
    for (const [key, value] of Object.entries(sourceList)) {
      const engRegexLower = (value.engRegex || '').toLowerCase();
      const engModLower = (value.engMod || '').toLowerCase();
      
      if (engRegexLower.includes(lowerPattern) || engModLower.includes(lowerPattern)) {
        matches.push(value);
      }
    }
  }
  
  return matches;
}

function convertRegexWithDetails() {
  if (window.convertPoe2VendorRegex?.()) return;
  convertMapSearchRegex();
}

function copyJpRegex() {
  const jpRegex = getElement('jpRegexOutput').textContent;
  navigator.clipboard.writeText(jpRegex).then(() => {
    if (typeof showNotification === 'function') {
      showNotification('コピーしました!');
    } else {
      alert('コピーしました!');
    }
  }).catch(err => {
    console.error('クリップボードへのコピーに失敗しました', err);
    if (typeof showNotification === 'function') {
      showNotification('❌ コピー失敗', true);
    } else {
      alert('クリップボードへのコピーに失敗しました。');
    }
  });
}
