let vendorInitialized = false;
let vendorInitPromise = null;

function labelToRegexPart(label) {
  return label.replace(/\+$/, '').replace(/#/g, '.*');
}

function toWeaponRegexPart(label) {
  return `: ${String(label).replace(/^: /, '')}`;
}

const WEAPON_GROUPS = [
  {
    name: '防具',
    items: [
      { key: 'helmet', label: '兜', regex: ': 兜' },
      { key: 'bodyArmour', label: '鎧', regex: ': 鎧' },
      { key: 'gloves', label: '手袋', regex: ': 手袋' },
      { key: 'boots', label: '靴', regex: ': 靴' },
      { key: 'shield', label: '盾', regex: ': 盾' },
    ]
  },
  {
    name: '片手武器',
    items: [
      // { key: 'claw', label: '鉤爪', regex: ': 鉤爪' },
      // { key: 'dagger', label: '短剣', regex: ': 短剣' },
      { key: 'wand', label: 'ワンド', regex: ': ワンド' },
      // { key: 'oneHandSword', label: '片手剣', regex: ': 片手剣' },
      // { key: 'oneHandAxe', label: '片手斧', regex: ': 片手斧' },
      { key: 'oneHandMace', label: '片手メイス', regex: ': 片手メ' },
      { key: 'sceptre', label: 'セプター', regex: ': セプター' },
      { key: 'spear', label: 'スピア', regex: ': スピア' },
      // { key: 'flail', label: 'フレイル', regex: ': フレイル' },
    ]
  },
  {
    name: '両手武器',
    items: [
      { key: 'bow', label: '弓', regex: ': 弓' },
      { key: 'staff', label: 'スタッフ', regex: ': スタッ'   },
      // { key: 'twoHandSword', label: '両手剣', regex: ': 両手剣' },
      // { key: 'twoHandAxe', label: '両手斧', regex: ': 両手斧' },
      { key: 'twoHandMace', label: '両手メイス', regex: ': 両手メ' },
      { key: 'quarterstaff', label: 'クォータースタッフ', regex: ': クォー' },
      // { key: 'fishingRod', label: '釣り竿', regex: ': 釣り竿' },
      { key: 'crossbow', label: 'クロスボウ', regex: ': クロス' },
      { key: 'talisman', label: 'タリスマン', regex: ': タリス' },
    ]
  },
  {
    name: 'オフハンド',
    items: [
      { key: 'quiver', label: '矢筒', regex: ': 矢筒' },
      // { key: 'shield', label: '盾', regex: ': 盾' },
      { key: 'buckler', label: 'バックラー', regex: ': バック' },
      { key: 'focus', label: 'フォーカス', regex: ': フォー' },
    ]
  },
];

const WEAPON_OPTIONS = WEAPON_GROUPS.flatMap(group => group.items);

const weaponMapping = Object.fromEntries(
  WEAPON_OPTIONS.map(({ key, label, regex }) => [key, regex])
);

function createDefaultWeaponSettings() {
  const weapon = {};
  const excludeWeapons = {};
  WEAPON_OPTIONS.forEach(({ key }) => {
    weapon[key] = false;
    excludeWeapons[key] = false;
  });
  return { weapon, excludeWeapons };
}

let vendorSettings: VendorSettings = {
  selected: {},
  ...createDefaultWeaponSettings()
};

let vendorProfiles: ProfileDictionary = {};

const MOVEMENT_SPEED_PCTS = [10, 15, 20, 25, 30];

function buildMovementSpeedRegex(pct) {
  return `移動ス.*${pct}%増`;
}

function createMovementSpeedItems() {
  const items = [
    { id: 'move_all', label: 'ALL', regex: '移動スピ' },
  ];
  for (const pct of MOVEMENT_SPEED_PCTS) {
    items.push({
      id: `move_${pct}`,
      label: `${pct}%`,
      regex: buildMovementSpeedRegex(pct),
    });
  }
  return items;
}

const VENDOR_GROUPS = [
  {
    name: '性質',
    items: [
      { id: 'prop_quality', label: '品質', regex: '品質:' },
      { id: 'prop_sockets', label: 'ソケット', regex: 'ソケット:' },
    ]
  },
  {
    name: 'スピード',
    items: [
      { id: 'speed_attack', label: 'アタックスピード', regex: 'ックスピ' },
      { id: 'speed_cast', label: 'キャストスピード', regex: 'ストスピ' },
    ]
  },
  {
    name: '移動速度',
    items: createMovementSpeedItems(),
  },
  {
    name: '共通',
    items: [
      { id: 'common_str', label: '筋力', regex: '筋力 +' },
      { id: 'common_dex', label: '器用さ', regex: '器用さ +' },
      { id: 'common_int', label: '知性', regex: '知性 +' },
      { id: 'common_all_attributes', label: '全ての能力値 ', regex: '能力値 +' },
      { id: 'common_max_life', label: '最大ライフ', regex: '大ライ' },
      { id: 'common_resist', label: '耐性', regex: '耐性' },
      { id: 'common_spirit', label: 'スピリット', regex: 'リット +' },
    ]
  },
  {
    name: 'レアリティ',
    items: [
      { id: 'rarity_normal', label: 'ノーマル', regex: 'マル$' },
      { id: 'rarity_magic', label: 'マジック', regex: 'ック$' },
      { id: 'rarity_rare', label: 'レア', regex: 'レア$' },
    ]
  },
  {
    name: 'ダメージMOD',
    items: [
      { id: 'build_phys_pct', label: '物理ダメージが#%増加する', regex: '理ダ.*増' },
      { id: 'build_fire_pct', label: '火ダメージが#%増加する', regex: '火ダ.*増' },
      { id: 'build_cold_pct', label: '冷気ダメージが#%増加する', regex: '気ダ.*増' },
      { id: 'build_lightning_pct', label: '雷ダメージが#%増加する', regex: '雷ダ.*増' },
      { id: 'build_phys_add', label: '物理ダメージを追加する', regex: '理.*ジを追' },
      { id: 'build_fire_add', label: '火ダメージを追加する', regex: '火.*ジを追' },
      { id: 'build_cold_add', label: '冷気ダメージを追加する', regex: '気.*ジを追' },
      { id: 'build_lightning_add', label: '雷ダメージを追加する', regex: '雷.*ジを追' },
      { id: 'build_all_attack_add', label: '(全)ダメージをアタックに追加', regex: 'をアタックに' },
      { id: 'build_phys_attack_add', label: '物理ダメージをアタックに追加', regex: '理ダ.*をア' },
      { id: 'build_fire_attack_add', label: '火ダメージをアタックに追加', regex: '火ダ.*をア' },
      { id: 'build_cold_attack_add', label: '冷気ダメージをアタックに追加', regex: '気ダ.*をア' },
      { id: 'build_lightning_attack_add', label: '雷ダメージをアタックに追加', regex: '雷ダ.*をア' },
    ]
  },
  {
    name: 'ジェムレベル',
    items: [
      { id: 'build_melee_level', label: '全ての近接スキルのレベル+', regex: 'の近接ス' },
      { id: 'build_projectile_level', label: '全ての投射物スキルのレベル+', regex: 'の投射物ス' },
      { id: 'build_spell_level', label: '全てのスペルスキル+', regex: 'のスペルス' },
      { id: 'build_fire_spell', label: '火スペルスキル+', regex: 'の火スペ' },
      { id: 'build_cold_spell', label: '冷気スペルスキル+', regex: 'の冷気スペ' },
      { id: 'build_lightning_spell', label: '雷スペルスキル+', regex: 'の雷スペ' },
      { id: 'build_chaos_spell', label: '混沌スペルスキル+', regex: 'の混沌スペ' },
      { id: 'build_physical_spell', label: '物理スペルスキル+', regex: 'の物理スペ' },
      { id: 'build_minion_skill', label: 'ミニオンスキル+', regex: '全てのミニ' },
    ]
  },
];

const VENDOR_COLUMNS = [
  { className: 'half-width', groupNames: ['性質', 'スピード', '移動速度', '共通', 'レアリティ'] },
  { className: 'half-width', groupNames: ['ダメージMOD', 'ジェムレベル'] },
  { className: 'vendor-weapon-column', groupNames: ['武器', 'NG武器'] }
];

// Reference: veiset/poe.re, poe2/src/pages/vendor/VendorResult.ts (2026-12-07).
// Keep our separate increased / added / added-to-attacks choices distinct.
const VENDOR_ENGLISH_REGEX: Record<string, string> = {
  prop_quality: 'y: \\+', prop_sockets: 'ts: S',
  speed_attack: 'ck spe', speed_cast: 'st spe',
  move_all: '\\d+% i.+mov',
  ...Object.fromEntries(MOVEMENT_SPEED_PCTS.map(pct => [`move_${pct}`, `${pct}% i.+mov`])),
  common_str: 'o (all a|str)', common_dex: 'o (all a|d)', common_int: 'o (all a|int)',
  common_all_attributes: 'o all a', common_max_life: '\\d.+m life',
  common_resist: 'resist', common_spirit: 'o sp',
  rarity_normal: 'y: n', rarity_magic: 'y: m', rarity_rare: 'y: r',
  build_phys_pct: '% i.+ph.+da', build_fire_pct: '% i.+f.+da',
  build_cold_pct: '% i.+co.+da', build_lightning_pct: '% i.+l.+da',
  build_phys_add: '\\d ph.+ge$', build_fire_add: '\\d f.+ge$',
  build_cold_add: '\\d co.+ge$', build_lightning_add: '\\d l.+ge$',
  build_all_attack_add: 'to attacks',
  build_phys_attack_add: '\\d ph.+to att', build_fire_attack_add: '\\d f.+to att',
  build_cold_attack_add: '\\d co.+to att', build_lightning_attack_add: '\\d l.+to att',
  build_melee_level: '^\\+.*ee skills$', build_projectile_level: '^\\+.*ile skills$',
  build_spell_level: '^\\+.*all sp.*ls$', build_fire_spell: '^\\+.*re sp.*ls$',
  build_cold_spell: '^\\+.*ld sp.*ls$', build_lightning_spell: '^\\+.*ng sp.*ls$',
  build_chaos_spell: '^\\+.*os sp.*ls$', build_physical_spell: '^\\+.*al sp.*ls$',
  build_minion_skill: '^\\+.*ion skills$',
};
const VENDOR_ENGLISH_WEAPONS: Record<string, string> = {
  helmet: 'he', bodyArmour: 'bod', gloves: 'gl', boots: 'boo', shield: 'sh',
  wand: 'wa', oneHandMace: 'on', sceptre: 'sc', spear: 'spe', bow: 'bow', staff: 'st',
  twoHandMace: 'tw', quarterstaff: 'qua', crossbow: 'cr', talisman: 'tali',
  quiver: 'qui', buckler: 'bu', focus: 'fo',
};

const vendorItemMap = {};
VENDOR_GROUPS.forEach(group => {
  group.items.forEach(item => {
    vendorItemMap[item.id] = { ...item, group: group.name, engRegex: VENDOR_ENGLISH_REGEX[item.id] };
  });
});

// 複数選択時に (火|理).*… の形式へまとめる設定
const VENDOR_REGEX_MERGE_CONFIG = [
  {
    suffix: ' +',
    items: {
      common_str: '筋力',
      common_dex: '器用さ',
      common_int: '知性',
      common_all_attributes: '能力値',
      common_spirit: 'リット',
    },
    alwaysIncludePrefixes: ['能力値'],
    alwaysIncludeWhenAny: ['common_str', 'common_dex', 'common_int'],
  },
  {
    suffix: 'ダ.*増',
    items: {
      build_phys_pct: '理',
      build_fire_pct: '火',
      build_cold_pct: '気',
      build_lightning_pct: '雷',
    },
  },
  {
    suffix: '.*ジを追',
    items: {
      build_phys_add: '理',
      build_fire_add: '火',
      build_cold_add: '気',
      build_lightning_add: '雷',
    },
  },
  {
    suffix: 'ダ.*をア',
    items: {
      build_phys_attack_add: '理',
      build_fire_attack_add: '火',
      build_cold_attack_add: '気',
      build_lightning_attack_add: '雷',
    },
  },
  {
    prefixLiteral: 'の',
    suffix: 'スペ',
    items: {
      build_fire_spell: '火',
      build_cold_spell: '冷気',
      build_lightning_spell: '雷',
      build_chaos_spell: '混沌',
      build_physical_spell: '物理',
    },
  },
  {
    prefixLiteral: 'の',
    suffix: 'ス',
    items: {
      build_melee_level: '近接',
      build_projectile_level: '投射物',
    },
  },
  {
    prefixLiteral: '移動ス.*',
    suffix: '増',
    items: Object.fromEntries(
      MOVEMENT_SPEED_PCTS.map(pct => [`move_${pct}`, `${pct}%`])
    ),
  },
];

const VENDOR_ENGLISH_REGEX_MERGE_CONFIG = [
  {prefixLiteral: 'o ', suffix: '',
    items: {common_str: 'str', common_dex: 'd', common_int: 'int', common_all_attributes: 'all a', common_spirit: 'sp'},
    alwaysIncludePrefixes: ['all a'], alwaysIncludeWhenAny: ['common_str', 'common_dex', 'common_int']},
  {prefixLiteral: '% i.+', suffix: '.+da',
    items: {build_phys_pct: 'ph', build_fire_pct: 'f', build_cold_pct: 'co', build_lightning_pct: 'l'}},
  {prefixLiteral: '\\d ', suffix: '.+ge$',
    items: {build_phys_add: 'ph', build_fire_add: 'f', build_cold_add: 'co', build_lightning_add: 'l'}},
  {prefixLiteral: '\\d ', suffix: '.+to att',
    items: {build_phys_attack_add: 'ph', build_fire_attack_add: 'f', build_cold_attack_add: 'co', build_lightning_attack_add: 'l'}},
  {prefixLiteral: '^\\+.*', suffix: ' sp.*ls$',
    items: {build_fire_spell: 're', build_cold_spell: 'ld', build_lightning_spell: 'ng', build_chaos_spell: 'os', build_physical_spell: 'al'}},
  {prefixLiteral: '^\\+.*', suffix: ' skills$', items: {build_melee_level: 'ee', build_projectile_level: 'ile'}},
  {suffix: '% i.+mov', items: Object.fromEntries(MOVEMENT_SPEED_PCTS.map(pct => [`move_${pct}`, String(pct)]))},
  {prefixLiteral: 'y: ', suffix: '', items: {rarity_normal: 'n', rarity_magic: 'm', rarity_rare: 'r'}},
];

function sortAlternationPrefixes(prefixes) {
  return [...prefixes].sort((a, b) => b.length - a.length);
}

function buildMergedRegexPart(prefixes, mergeConfig) {
  const ordered = sortAlternationPrefixes(prefixes);
  const alternation = ordered.join('|');
  if (mergeConfig.prefixLiteral) {
    return `${mergeConfig.prefixLiteral}(${alternation})${mergeConfig.suffix}`;
  }
  return `(${alternation})${mergeConfig.suffix}`;
}

function applyAlwaysIncludePrefixes(activePrefixes, mergeConfig, selectedIds) {
  const extras = mergeConfig.alwaysIncludePrefixes;
  const triggers = mergeConfig.alwaysIncludeWhenAny;
  if (!extras?.length || !triggers?.some(id => selectedIds.has(id))) {
    return activePrefixes;
  }
  const merged = [...activePrefixes];
  extras.forEach(prefix => {
    if (!merged.includes(prefix)) merged.push(prefix);
  });
  return merged;
}

function buildOptimizedVendorRegexParts(settings = vendorSettings, language = currentLanguage) {
  const selectedItems = getSelectedItems(settings);
  const selectedIds = new Set(selectedItems.map(item => item.id));
  const usedIds = new Set<string>();
  const parts = [];

  if (language === 'en') {
    const movementIds = MOVEMENT_SPEED_PCTS.map(pct => `move_${pct}`);
    if (selectedIds.has('move_all') || movementIds.every(id => selectedIds.has(id))) {
      parts.push(VENDOR_ENGLISH_REGEX.move_all);
      ['move_all', ...movementIds].forEach(id => usedIds.add(id));
    }
  }
  const mergeConfigs = language === 'en' ? VENDOR_ENGLISH_REGEX_MERGE_CONFIG : VENDOR_REGEX_MERGE_CONFIG;
  mergeConfigs.forEach(mergeConfig => {
    let activePrefixes = Object.entries(mergeConfig.items)
      .filter(([id]) => selectedIds.has(id) && !usedIds.has(id))
      .map(([, prefix]) => prefix);

    if (activePrefixes.length >= 2) {
      activePrefixes = applyAlwaysIncludePrefixes(activePrefixes, mergeConfig, selectedIds);
      parts.push(buildMergedRegexPart(activePrefixes, mergeConfig));
      Object.keys(mergeConfig.items).forEach(id => {
        if (selectedIds.has(id)) usedIds.add(id);
      });
    }
  });

  selectedItems.forEach(item => {
    if (!usedIds.has(item.id)) {
      parts.push(getItemRegexPart(item, language));
    }
  });

  return parts;
}

function getItemRegexPart(item, language = currentLanguage) {
  if (language === 'en') {
    if (!item.engRegex) throw new Error('英語Regexが未設定です: ' + item.id);
    return item.engRegex;
  }
  return item.regex ?? labelToRegexPart(item.label);
}

function getSelectedItems(settings = vendorSettings) {
  const selected = settings?.selected || {};
  return Object.entries(selected)
    .filter(([, value]) => value)
    .map(([id]) => vendorItemMap[id])
    .filter(Boolean);
}

function buildVendorWeaponRegex(selected: Record<string, boolean> = {}) {
  const english = currentLanguage === 'en';
  const names = [...new Set(Object.entries(selected)
    .filter(([key, value]) => value && weaponMapping[key])
    .map(([key]) => english ? VENDOR_ENGLISH_WEAPONS[key] : weaponMapping[key].replace(/^: /, '')))];
  if (names.some(name => !name)) throw new Error('装備の英語Regexが未設定です。');
  if (names.length === 0) return '';
  const prefix = english ? 's: ' : ': ';
  return prefix + (names.length === 1 ? names[0] : `(${names.join('|')})`);
}

function generateVendorRegex() {
  const settings = vendorSettings;
  const parts = buildOptimizedVendorRegexParts(settings);

  const weapons = buildVendorWeaponRegex(settings.weapon);
  if (weapons) parts.push(weapons);

  const mainRegex = parts.join('|');
  const excludeWeapons = buildVendorWeaponRegex(settings.excludeWeapons);

  if (mainRegex && excludeWeapons) {
    return `"${mainRegex}" "!.*(?:${excludeWeapons})"`;
  }
  if (mainRegex) return `"${mainRegex}"`;
  if (excludeWeapons) return `"!.*(?:${excludeWeapons})"`;
  return '';
}

function updateVendorCharCount() {
  const result = getElement('vendorRegexOutput')?.textContent || '';
  const charCount = result.length;
  const charCountElement = getElement('vendorCharCount');

  if (charCountElement) {
    charCountElement.textContent = `文字数: ${charCount}`;
    if (charCount > POE2_REGEX_CHAR_LIMIT) {
      charCountElement.style.color = 'red';
      charCountElement.textContent += ` (${POE2_REGEX_CHAR_LIMIT}文字を超えています)`;
    } else {
      charCountElement.style.color = '';
    }
  }
}

function copyVendorRegex() {
  const regex = getElement('vendorRegexOutput')?.textContent || '';
  if (regex) {
    navigator.clipboard.writeText(regex)
      .then(() => showNotification('コピーしました！'))
      .catch(err => {
        console.error('コピー失敗:', err);
        showNotification('❌ コピー失敗', true);
      });
  } else {
    showNotification('コピーする内容がありません', true);
  }
}

function resetVendorSettings() {
  vendorSettings = {
    selected: {},
    ...createDefaultWeaponSettings()
  };
  document.querySelectorAll<HTMLInputElement>('#vendorContent input[type="checkbox"]').forEach(cb => {
    cb.checked = false;
  });
  updateVendorRegex();
  removeStoredValue('poe2_vendorSettings');
  showNotification('ベンダー設定をリセットしました');
}

function saveVendorSettings() {
  writeStoredJson('poe2_vendorSettings', vendorSettings);
}

function loadVendorSettings() {
  const saved = readStoredText('poe2_vendorSettings');
  if (!saved) return;

  try {
    const parsed = readStoredJson('poe2_vendorSettings');
    const defaults = createDefaultWeaponSettings();
    vendorSettings = {
      selected: parsed.selected || {},
      weapon: { ...defaults.weapon, ...parsed.weapon },
      excludeWeapons: { ...defaults.excludeWeapons, ...parsed.excludeWeapons }
    };
    applyVendorSettings();
  } catch (e) {
    console.error('設定の読み込みエラー:', e);
  }
}

function applyVendorSettings() {
  document.querySelectorAll<HTMLInputElement>('#vendorContent input[type="checkbox"]').forEach(checkbox => {
    const vendorId = checkbox.dataset.vendorId;
    if (vendorId) {
      checkbox.checked = !!vendorSettings.selected[vendorId];
      return;
    }

    const id = checkbox.id.replace('vendor-', '');
    if (id.startsWith('weapon-')) {
      const weaponKey = id.replace('weapon-', '');
      checkbox.checked = vendorSettings.weapon?.[weaponKey] || false;
    } else if (id.startsWith('exclude-')) {
      const excludeKey = id.replace('exclude-', '');
      checkbox.checked = vendorSettings.excludeWeapons?.[excludeKey] || false;
    }
  });
  updateVendorRegex();
}

function handleVendorCheckboxChange(checkbox) {
  const vendorId = checkbox.dataset.vendorId;
  if (vendorId) {
    vendorSettings.selected[vendorId] = checkbox.checked;
  } else {
    const id = checkbox.id.replace('vendor-', '');
    if (id.startsWith('weapon-')) {
      vendorSettings.weapon[id.replace('weapon-', '')] = checkbox.checked;
    } else if (id.startsWith('exclude-')) {
      vendorSettings.excludeWeapons[id.replace('exclude-', '')] = checkbox.checked;
    }
  }
  updateVendorRegex();
}

function setupVendorEventListeners() {
  document.querySelectorAll<HTMLInputElement>('#vendorContent input[type="checkbox"]').forEach(checkbox => {
    if (checkbox.hasEventListener) return;
    checkbox.addEventListener('change', function() {
      handleVendorCheckboxChange(this);
    });
    checkbox.hasEventListener = true;
  });
}

function createVendorCheckboxRow(labelText, checkbox) {
  const row = document.createElement('div');
  row.style.marginBottom = '8px';

  const label = document.createElement('label');
  label.className = 'input-label';
  label.style.fontSize = '0.9em';
  label.appendChild(checkbox);
  label.appendChild(document.createTextNode(` ${labelText}`));
  row.appendChild(label);
  return row;
}

function createVendorItemCheckbox(item) {
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.id = `vendor-item-${item.id}`;
  checkbox.dataset.vendorId = item.id;
  checkbox.checked = !!vendorSettings.selected[item.id];
  return checkbox;
}

function createWeaponCheckbox(weapon, isExclude) {
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.id = isExclude ? `vendor-exclude-${weapon.key}` : `vendor-weapon-${weapon.key}`;
  if (isExclude) {
    checkbox.checked = vendorSettings.excludeWeapons?.[weapon.key] || false;
  } else {
    checkbox.checked = vendorSettings.weapon?.[weapon.key] || false;
  }
  return checkbox;
}

function createVendorPercentGrid(group) {
  const grid = document.createElement('div');
  grid.style.cssText = 'display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 8px;';

  group.items.forEach(item => {
    const label = document.createElement('label');
    label.className = 'input-label';
    label.style.fontSize = '0.9em';
    label.appendChild(createVendorItemCheckbox(item));
    label.appendChild(document.createTextNode(` ${item.label}`));
    grid.appendChild(label);
  });

  return grid;
}

function buildWeaponGroupsUI(isExclude) {
  const container = document.createDocumentFragment();

  WEAPON_GROUPS.forEach((group, groupIndex) => {
    const subTitle = document.createElement('h4');
    subTitle.textContent = group.name;
    subTitle.style.cssText = groupIndex === 0
      ? 'color: var(--accent-primary); font-size: 0.85em; margin: 0 0 8px; font-weight: 600;'
      : 'color: var(--accent-primary); font-size: 0.85em; margin: 12px 0 8px; font-weight: 600;';
    container.appendChild(subTitle);

    const grid = document.createElement('div');
    grid.className = 'vendor-weapon-grid';
    group.items.forEach(weapon => {
      const label = document.createElement('label');
      label.className = 'input-label';
      label.appendChild(createWeaponCheckbox(weapon, isExclude));
      label.appendChild(document.createTextNode(` ${weapon.label}`));
      grid.appendChild(label);
    });
    container.appendChild(grid);
  });

  return container;
}

function buildCategorySection(groupName, isFirstInColumn) {
  if (groupName === '武器') {
    const section = document.createElement('div');
    section.className = 'vendor-weapon-section';

    const title = document.createElement('h3');
    title.textContent = '装備ベース';
    title.style.cssText = 'color: var(--accent-primary); border-bottom: 2px solid var(--accent-primary);';
    section.appendChild(title);

    const note = document.createElement('p');
    note.textContent = '選択した装備タイプは、ソケットやリンクに関係なく常にハイライトされます';
    note.style.cssText = 'color: #FCA5A5;';
    section.appendChild(note);

    section.appendChild(buildWeaponGroupsUI(false));
    return section;
  }

  if (groupName === 'NG武器') {
    const section = document.createElement('div');
    section.className = 'vendor-weapon-section';

    const title = document.createElement('h3');
    title.textContent = 'NG装備ベース（除外）';
    title.className = 'vendor-ng-title';
    title.style.cssText = 'color: #FCA5A5; border-bottom: 2px solid #FCA5A5;';
    section.appendChild(title);

    const note = document.createElement('p');
    note.textContent = '選択した装備タイプを除外します（これらの装備はハイライトされません）';
    note.style.cssText = 'color: #FCA5A5;';
    section.appendChild(note);

    section.appendChild(buildWeaponGroupsUI(true));
    return section;
  }

  const group = VENDOR_GROUPS.find(entry => entry.name === groupName);
  if (!group) return null;

  const section = document.createElement('div');

  const title = document.createElement('h3');
  title.textContent = group.name;
  title.style.cssText = 'color: var(--accent-primary); margin-bottom: 16px; border-bottom: 2px solid var(--accent-primary); padding-bottom: 8px;';
  if (!isFirstInColumn) {
    title.style.marginTop = '24px';
  }
  section.appendChild(title);

  if (groupName === '移動速度') {
    section.appendChild(createVendorPercentGrid(group));
  } else {
    group.items.forEach(item => {
      section.appendChild(createVendorCheckboxRow(item.label, createVendorItemCheckbox(item)));
    });
  }

  return section;
}

function buildVendorGroupsUI() {
  const container = getElement('vendorGroupsContainer');
  if (!container) return;

  container.innerHTML = '';

  const columnsWrapper = document.createElement('div');
  columnsWrapper.className = 'three-columns';

  VENDOR_COLUMNS.forEach(column => {
    const columnEl = document.createElement('div');
    if (column.className) columnEl.className = column.className;

    column.groupNames.forEach((groupName, index) => {
      const section = buildCategorySection(groupName, index === 0);
      if (section) columnEl.appendChild(section);
    });

    columnsWrapper.appendChild(columnEl);
  });

  container.appendChild(columnsWrapper);
}

function saveVendorProfile() {
  const profileName = getElement('vendorProfileName').value.trim();
  if (!profileName) {
    showNotification('プロファイル名を入力してください', true);
    return;
  }

  if (vendorProfiles[profileName] && !confirm(`${profileName} は既に存在します。上書きしますか?`)) {
    return;
  }

  vendorProfiles[profileName] = {
    settings: JSON.parse(JSON.stringify(vendorSettings)),
    timestamp: Date.now()
  };

  if (!writeStoredJson('poe2_vendorProfiles', vendorProfiles)) return false;
  updateVendorProfileList();
  showNotification(`"${profileName}" を保存しました`);
  getElement('vendorProfileName').value = '';

  if (typeof updateSavedRegexDisplay === 'function') {
    updateSavedRegexDisplay();
  }
}

function loadVendorProfile() {
  const profileName = getElement('vendorProfileList').value;
  if (!profileName) {
    getElement('vendorProfileName').value = '';
    return;
  }
  if (!vendorProfiles[profileName]) {
    showNotification('プロファイルを選択してください', true);
    return;
  }

  try {
    const defaults = createDefaultWeaponSettings();
    const profileSettings = vendorProfiles[profileName].settings;
    vendorSettings = {
      selected: profileSettings.selected || {},
      weapon: { ...defaults.weapon, ...profileSettings.weapon },
      excludeWeapons: { ...defaults.excludeWeapons, ...profileSettings.excludeWeapons }
    };
    applyVendorSettings();
    getElement('vendorProfileName').value = profileName;
    showNotification(`"${profileName}" を読み込みました`);
  } catch (error) {
    console.error('プロファイル読み込みエラー:', error);
    showNotification('プロファイルの読み込みに失敗しました', true);
  }
}

function deleteVendorProfile() {
  const profileName = getElement('vendorProfileList').value;
  if (!profileName || !vendorProfiles[profileName]) {
    showNotification('削除するプロファイルを選択してください', true);
    return;
  }

  if (confirm(`本当に "${profileName}" を削除しますか?`)) {
    delete vendorProfiles[profileName];
    if (!writeStoredJson('poe2_vendorProfiles', vendorProfiles)) return false;
    updateVendorProfileList();
    getElement('vendorProfileName').value = '';
    showNotification(`"${profileName}" を削除しました`);

    if (typeof updateSavedRegexDisplay === 'function') {
      updateSavedRegexDisplay();
    }
  }
}

function loadVendorProfileDirectly(profileName) {
  initializeVendor().then(() => {
    const profile = vendorProfiles[profileName];
    if (!profile) {
      showNotification('プロファイルが見つかりません', true);
      return;
    }

    const defaults = createDefaultWeaponSettings();
    const profileSettings = profile.settings;
    vendorSettings = {
      selected: profileSettings.selected || {},
      weapon: { ...defaults.weapon, ...profileSettings.weapon },
      excludeWeapons: { ...defaults.excludeWeapons, ...profileSettings.excludeWeapons }
    };
    applyVendorSettings();

    const profileNameInput = getElement('vendorProfileName');
    const profileList = getElement('vendorProfileList');
    if (profileNameInput) profileNameInput.value = profileName;
    if (profileList) profileList.value = profileName;

    showNotification(`"${profileName}" を読み込みました`);
  });
}

function generateVendorRegexFromProfile(profile) {
  if (!profile || !profile.settings) return '(無効なプロファイル)';

  const originalSettings = JSON.parse(JSON.stringify(vendorSettings));
  try {
    const defaults = createDefaultWeaponSettings();
    const profileSettings = profile.settings;
    vendorSettings = {
      selected: profileSettings.selected || {},
      weapon: { ...defaults.weapon, ...profileSettings.weapon },
      excludeWeapons: { ...defaults.excludeWeapons, ...profileSettings.excludeWeapons }
    };
    return generateVendorRegex() || '(空のRegex)';
  } catch (error) {
    console.error('Error generating vendor regex from profile:', error);
    return '(エラー: Regex生成失敗)';
  } finally {
    vendorSettings = originalSettings;
  }
}

function getVendorItemLabel(itemId) {
  return vendorItemMap[itemId]?.label || itemId;
}

function getWeaponLabel(weaponKey) {
  const weapon = WEAPON_OPTIONS.find(item => item.key === weaponKey);
  return weapon ? weapon.label : weaponKey;
}

function initializeVendor() {
  if (vendorInitialized) {
    return Promise.resolve();
  }

  if (vendorInitPromise) {
    return vendorInitPromise;
  }

  vendorInitPromise = new Promise<void>((resolve) => {
    const savedProfiles = readStoredText('poe2_vendorProfiles');
    if (savedProfiles) {
      try {
        vendorProfiles = readStoredJson('poe2_vendorProfiles');
        updateVendorProfileList();
      } catch (e) {
        console.error('プロファイル読み込みエラー:', e);
        vendorProfiles = {};
      }
    }

    const profileList = getElement('vendorProfileList');
    if (profileList && !profileList.hasEventListener) {
      profileList.addEventListener('change', function() {
        if (this.value) loadVendorProfile();
        else getElement('vendorProfileName').value = '';
      });
      profileList.hasEventListener = true;
    }

    buildVendorGroupsUI();
    setupVendorEventListeners();
    loadVendorSettings();
    updateVendorRegex();

    window.applyVendorSettings = applyVendorSettings;
    window.updateVendorRegex = updateVendorRegex;
    window.loadVendorProfileDirectly = loadVendorProfileDirectly;
    window.generateVendorRegexFromProfile = generateVendorRegexFromProfile;
    window.getVendorItemLabel = getVendorItemLabel;
    window.getWeaponLabel = getWeaponLabel;
    window.vendorSettings = vendorSettings;
    window.VENDOR_GROUPS = VENDOR_GROUPS;
    window.VENDOR_COLUMNS = VENDOR_COLUMNS;
    window.WEAPON_OPTIONS = WEAPON_OPTIONS;
    window.WEAPON_GROUPS = WEAPON_GROUPS;

    vendorInitialized = true;
    resolve();
  });

  return vendorInitPromise;
}

function handleVendorTabActivation() {
  initializeVendor().catch(error => {
    console.error('Vendor initialization error:', error);
  });
}

document.addEventListener('DOMContentLoaded', function() {
  const vendorTab = document.querySelector<HTMLElement>('a[data-tab="vendorContent"]');
  if (vendorTab && !vendorTab.hasEventListener) {
    vendorTab.addEventListener('click', function() {
      setTimeout(handleVendorTabActivation, 100);
    });
    vendorTab.hasEventListener = true;
  }

  const vendorContentElem = getElement('vendorContent');
  if (window.location.hash === '#vendor' ||
      (vendorContentElem && vendorContentElem.style.display === 'block')) {
    setTimeout(handleVendorTabActivation, 200);
  }

  if (!window.vendorHashChangeHandler) {
    window.vendorHashChangeHandler = function() {
      if (window.location.hash === '#vendor') {
        setTimeout(handleVendorTabActivation, 100);
      }
    };
    window.addEventListener('hashchange', window.vendorHashChangeHandler);
  }
});

window.copyVendorRegex = copyVendorRegex;
window.resetVendorSettings = resetVendorSettings;
window.initializeVendor = initializeVendor;
window.saveVendorProfile = saveVendorProfile;
window.loadVendorProfile = loadVendorProfile;
window.deleteVendorProfile = deleteVendorProfile;
window.generateVendorRegex = generateVendorRegex;
window.generateVendorRegexFromProfile = generateVendorRegexFromProfile;
window.vendorSettings = vendorSettings;
