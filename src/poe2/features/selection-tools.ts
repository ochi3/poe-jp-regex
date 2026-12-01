function siteGame(): string {return 'poe2';}
function selectionPanels(): SelectionPanel[] {
  return [
    ...(['item','relic'] as const).map(type=>({outputId:type+'AffixOutput',choices:()=>{
      const page=poe2AffixPages.get(type);if(!page)return [];
      return page.rows.filter(m=>page.selected.has(m.key)).map(mod=>({kind:'選択',label:page.label(mod.name,mod.engName)+' / '+page.label(mod.text,mod.engText),remove:()=>{page.selected.delete(mod.key);page.render();page.updateOutput();}}));
    }})),
    {outputId:'combinedRegexOutput',choices:()=>[...checkedMods].map(([key,state])=>({kind:state==='ng'?'NG':'欲しい',label:formatModText(currentLanguage==='ja'?ModList[key]?.mod:ModList[key]?.engMod,ModList[key]?.value)||key,remove:()=>{checkedMods.delete(key);saveModCheckboxState();updateModList();updateCombinedRegex();}}))},
    {outputId:'tabletRegexOutput',choices:()=>[...tabletCheckedMods].map(key=>({kind:'選択',label:formatTabletModText(currentLanguage==='ja'?tabletModList[key]?.mod:tabletModList[key]?.engMod,tabletModList[key]?.value)||key,remove:()=>{tabletCheckedMods.delete(key);saveTabletState();updateTabletModList();updateTabletCombinedRegex();}}))},
  ];
}
