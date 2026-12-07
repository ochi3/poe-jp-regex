function getPageRegexSource(tab: string): RegexSourceLink | undefined {
  if (tab === 'mapContent') return {path: 'data/poe2/map-mods.json'};
  if (tab === 'tabletContent') return {path: 'data/poe2/tablet-mods.json'};
  if (tab === 'itemContent' || tab === 'relicContent') {
    const type = tab === 'itemContent' ? 'item' : 'relic';
    const page = poe2AffixPages.get(type);
    const selected = page?.el<HTMLSelectElement>('.affix-base')?.value;
    const path = page?.index && page.profileForBase(selected)?.file;
    return {path: path || `data/poe2/${type === 'item' ? 'items' : 'relics'}`, folder: !path};
  }
  if (tab === 'transContent') {
    const target = getConvertTarget();
    if (target === 'vendor') return {path: 'src/poe2/features/vendor-conversion.ts', code: true};
    return {path: `data/poe2/${target === 'tablet' ? 'tablet' : 'map'}-mods.json`};
  }
  if (tab === 'vendorContent') return {path: 'src/poe2/features/vendor.ts', code: true};
  if (tab === 'itemTransContent') return {path: 'assets/vendor/jp-poe2-utils-translator.js', code: true};
}
