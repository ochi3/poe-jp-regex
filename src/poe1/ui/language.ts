function toggleLanguage() {
    setLanguage(currentLanguage === 'ja' ? 'en' : 'ja');
}

/** 指定言語に切り替え（同じ言語なら何もしない） */
function setLanguage(lang: string) {
    if (lang !== 'ja' && lang !== 'en') return;
    if (currentLanguage === lang) return;

    currentLanguage = lang;
    writeStoredText('poeLanguage', String(currentLanguage));
    updateLanguageUI();
    if(typeof refreshItemBaseOptions==='function')refreshItemBaseOptions();

    updateModList();
    updateCombinedRegex();
    renderscarablist();
    renderessencelist();
    rendertattoolist();
    renderrunegraftlist();
    renderbeastlist();
    updateScarabRegex();
    updateEssenceRegex();
    updateBeastRegex();
    updateTattooRegex();
    updateRunegraftRegex();
    // リコンビ / フラスコ Mod の表示と Regex を切替
    if (typeof updateSeparatedItemModLists === 'function' && typeof rawItemMods !== 'undefined' && rawItemMods.length) {
        updateSeparatedItemModLists();
        updateCombinedItemRegex();
    }
    if (typeof updateSeparatedFlaskModLists === 'function' && typeof rawFlaskMods !== 'undefined' && rawFlaskMods.length) {
        updateSeparatedFlaskModLists();
        updateCombinedFlaskRegex();
    }
    // 保存済み一覧が表示中なら再描画
    const savedContent = getElement('savedContent');
    if (savedContent && savedContent.style.display !== 'none') {
        if (typeof updateSavedRegexDisplay === 'function') updateSavedRegexDisplay();
    }
}

/**
 * 言語設定を読み込み、UIを更新する
 */
function loadLanguageState() {
    const savedLanguage = readStoredText('poeLanguage');
    if (savedLanguage === 'ja' || savedLanguage === 'en') {
        currentLanguage = savedLanguage;
    }
    initLangSupportBadges();
    bindLangBadgeClicks();
    updateLanguageUI();
}

// Mod名の#プレースホルダーを実際の値で置換して表示
function formatModText(text: string, value: string): string {
    if (!text) return text || '';
    if (!value) return text;

    const textParts = text.split('|');
    const valueParts = value.split('|');

    const result = textParts.map((part, i) => {
        const v = valueParts[i] !== undefined ? valueParts[i] : valueParts[0];
        if (!v || v === '1') return part;
        return part
            .replace(/\(##\)/g, `(${v})`)
            .replace(/##/g, v)
            .replace(/#/g, v);
    });

    return result.join('\n');
}

/** Use exactly the same name for display and sorting. */
function getCatalogDisplayName(name: string, data: CatalogEntry): string {
  return currentLanguage === 'en' ? data.engName || name : name;
}
