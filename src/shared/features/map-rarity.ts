function getMapRarities(): {normal: boolean; magic: boolean; rare: boolean} {
    return {
        normal: !!document.querySelector<HTMLInputElement>('#normalCheckbox')?.checked,
        magic: !!document.querySelector<HTMLInputElement>('#magicCheckbox')?.checked,
        rare: !!document.querySelector<HTMLInputElement>('#rareCheckbox')?.checked
    };
}
function setMapRarities(value: {normal?: boolean; magic?: boolean; rare?: boolean} = {}): void {
    for (const key of ['normal', 'magic', 'rare']) {
        const input = document.getElementById(key + 'Checkbox') as HTMLInputElement;
        if (input) input.checked = !!value?.[key];
    }
}
function generateMapRarityRegex(): string {
    const selected = getMapRarities();
    const values = ['normal', 'magic', 'rare'].filter(key => selected[key]);
    if (!values.length) return '';
    const tokens = values.map(key => currentLanguage === 'ja' ? {normal:'マル', magic:'ック', rare:'レア'}[key] : {normal:'n',magic:'m',rare:'r'}[key]);
    const body = tokens.length === 1 ? tokens[0] : '(' + tokens.join('|') + ')';
    return '"' + (currentLanguage === 'ja' ? body + '$' : 'y: ' + body) + '"';
}

function getMapTradeRarity(): string | null {
    const selected = getMapRarities();
    const values = ['normal', 'magic', 'rare'].filter(key => selected[key]);
    if (values.length === 2) {
        alert('トレードAPIはレアリティ2種類の指定に対応していません。1種類、または3種類を選択してください。');
        return null;
    }
    return values.length === 1 ? values[0] : 'nonunique';
}
