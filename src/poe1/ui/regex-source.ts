function getPageRegexSource(tab: string): RegexSourceLink | undefined {
  const files: Record<string, string> = {
    mapContent: 'data/poe1/map-mods.json', chartContent: 'data/poe1/chart-mods.json',
    transContent: 'data/poe1/map-mods.json', beastContent: 'data/poe1/beastlist.json',
    scarabContent: 'data/poe1/scarablist.json', essenceContent: 'data/poe1/essencelist.json',
    tattooContent: 'data/poe1/tattoolist.json', runegraftContent: 'data/poe1/runegraftlist.json',
  };
  if (files[tab]) return {path: files[tab]};
  if (tab === 'itemContent') {
    const selected = (document.getElementById('itemTypeSelect') as HTMLSelectElement)?.value;
    const base = selected ? getItemBaseOption(selected) : undefined;
    const path = base?.file || itemFileMapping[base?.itemType || selected];
    return {path: path || 'data/poe1/items', folder: !path};
  }
  if (tab === 'flaskContent') {
    const path = flaskFileMapping[(document.getElementById('flaskTypeSelect') as HTMLSelectElement)?.value];
    return {path: path || 'data/poe1/flasks', folder: !path};
  }
  if (tab === 'vendorContent') return {path: 'src/poe1/features/vendor.ts', code: true};
  if (tab === 'itemTransContent') return {path: 'assets/vendor/jp-poe-utils-translator.js', code: true};
}
