interface Poe2AffixEntry extends AffixMod {key:string;required_level:number;max_level?:number;generation_type:string;}
interface Poe2AffixIndex {
  profiles:{id:string;kind:string;itemClass:string;name:string;engName:string;file:string;bases:string[];variants?:{tags:string[];bases:string[]}[]}[];
  bases:Record<string,{name:string;engName:string;width:number;height:number}>;
}
const poe2AffixPages=new Map<string,Poe2AffixPage>();
let poe2AffixIndexRequest:Promise<Poe2AffixIndex>;
function getPoe2AffixIndex():Promise<Poe2AffixIndex>{
  if(!poe2AffixIndexRequest)poe2AffixIndexRequest=fetch('data/poe2/affix-profiles.json').then(r=>{
    if(!r.ok)throw Error('データ索引を取得できませんでした。');return r.json();
  }).catch(error=>{poe2AffixIndexRequest=undefined;throw error;});
  return poe2AffixIndexRequest;
}
function poe2AffixRegex(mods:Poe2AffixEntry[],language:string):string{
  const patterns=[...new Set(mods.map(mod=>{
    const custom=language==='en'?mod.enRegex:mod.regex;
    if(custom)return custom;
    const name=language==='en'?mod.engName:mod.name;
    return (name||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  }).filter(Boolean))];
  const regex=patterns.join('|');
  return /\s/.test(regex)?`"${regex}"`:regex;
}
class Poe2AffixPage {
  root:HTMLElement;index:Poe2AffixIndex;rows:Poe2AffixEntry[]=[];selected=new Set<string>();
  profileId='';base='';request=0;loaded=false;loading:Promise<void>;state:any;
  modal:HTMLDialogElement;modalRows:Poe2AffixEntry[]=[];modalSelected=new Set<string>();
  baseSearch:SelectSearch;
  categorySearch:SelectSearch;
  constructor(public type:'item'|'relic'){
    this.root=document.getElementById(type+'AffixPage');if(!this.root)return;
    this.state=readStoredJson('poe2_'+type+'AffixState');
    this.root.innerHTML=`
      <div class="input-group affix-presets">
        <input type="text" class="large-input affix-preset-name" placeholder="プロファイル名" aria-label="プロファイル名">
        <button data-action="save">保存</button><button data-action="load">読み込み</button><button data-action="delete">削除</button>
        <select class="affix-presets-list" aria-label="保存プロファイル"><option value="">-- プロファイル選択 --</option></select>
      </div>
      <div class="output-area affix-output" id="${type}AffixOutput" aria-live="polite"></div>
      <div class="input-group"><button data-action="copy">コピー</button><button data-action="reset">リセット</button><span class="char-count affix-count"></span></div>
      <p class="affix-hint">MODグループをクリックし、接辞を選んで「適用」を押してください。</p>
      <div class="input-group affix-filters">
        <select class="affix-class" aria-label="部位"><option value="">-- 部位を選択 --</option></select>
        <select class="affix-base" aria-label="ベース"><option value="">-- ベースを選択 --</option></select>
        <label>アイテムレベル <input type="number" class="affix-level" min="1" max="100" placeholder="指定なし" aria-label="アイテムレベル"></label>
      </div>
      <input type="search" class="affix-search large-input" placeholder="接辞名・効果を検索（日英対応）" aria-label="MOD検索">
      <p class="affix-status" role="status"></p>
      <div class="two-columns"><div class="column"><h3 class="prefix-header">Prefix</h3><div class="affix-prefix"></div></div>
      <div class="column"><h3 class="suffix-header">Suffix</h3><div class="affix-suffix"></div></div></div>`;
    if(type==='relic')this.el('.affix-class').hidden=true;
    else this.categorySearch=new SelectSearch(this.el<HTMLSelectElement>('.affix-class'),'カテゴリーを検索');
    this.baseSearch=new SelectSearch(this.el<HTMLSelectElement>('.affix-base'),type==='item'?'装備名を検索':'レリック名を検索');
    this.el<HTMLSelectElement>('.affix-class').addEventListener('change',()=>{this.baseSearch.close(false);this.baseSearch.input.value='';this.populateBases();void this.loadBase();});
    this.el<HTMLSelectElement>('.affix-base').addEventListener('change',()=>void this.loadBase());
    this.el<HTMLInputElement>('.affix-search').addEventListener('input',()=>this.render());
    this.el<HTMLInputElement>('.affix-level').value=this.state.level||'';
    this.el<HTMLInputElement>('.affix-level').addEventListener('input',()=>{this.closeModal();this.trimSelection();this.render();this.updateOutput();});
    this.root.addEventListener('click',event=>{
      const action=(event.target as Element).closest<HTMLButtonElement>('[data-action]')?.dataset.action;
      if(action==='copy'){const value=this.regex();if(value)copyTextToClipboard(value);}
      if(action==='reset'){this.selected.clear();this.render();this.updateOutput();}
      if(action==='save')this.save();
      if(action==='load')void this.loadNamed(this.el<HTMLSelectElement>('.affix-presets-list').value);
      if(action==='delete')this.delete();
    });
    this.createModal();this.updatePresets();this.updateOutput(false);
  }
  el<T extends HTMLElement=HTMLElement>(selector:string):T{return this.root.querySelector<T>(selector);}
  label(ja:string,en:string){return currentLanguage==='en'?en:ja;}
  profiles(){return this.index.profiles.filter(p=>this.type==='relic'?p.kind==='relics':p.kind!=='relics');}
  profileForBase(value:string){return this.profiles().find(p=>value?.startsWith('group:')?p.id===value.slice(6):p.bases.includes(value));}
  async ensure(){
    if(this.loaded)return;
    if(this.loading)return this.loading;
    this.loading=this.initialize().finally(()=>{this.loading=undefined;});return this.loading;
  }
  async initialize(){
    this.el('.affix-status').textContent='データを読み込み中…';
    try{
      this.index=await getPoe2AffixIndex();this.populateClasses();
      const old=this.profileForBase(this.state.base);
      if(old)this.el<HTMLSelectElement>('.affix-class').value=old.itemClass;
      this.populateBases(this.state.base);this.loaded=true;
      await this.loadBase(this.state.mods);
    }catch(error){this.el('.affix-status').textContent='読み込みに失敗しました。ページを再読み込みしてください。';}
  }
  populateClasses(){
    const select=this.el<HTMLSelectElement>('.affix-class'),current=select.value;
    const classes=new Map(this.profiles().map(p=>[p.itemClass,this.label(p.name,p.engName)]));
    select.replaceChildren();
    const groups=[
      {name:this.label('防具','Armour'),ids:['Helmet','Body Armour','Gloves','Boots','Shield','Buckler','Focus']},
      {name:this.label('アクセサリー','Accessories'),ids:['Amulet','Ring','Belt']},
      {name:this.label('武器','Weapons'),ids:['Claw','Dagger','Wand','One Hand Sword','One Hand Axe','One Hand Mace','Sceptre','Flail','Bow','Crossbow','Spear','Staff','Warstaff','Two Hand Sword','Two Hand Axe','Two Hand Mace','Talisman','TrapTool','Quiver']},
      {name:this.label('ジュエル','Jewels'),ids:['Jewel']},
      {name:this.label('フラスコ・チャーム','Flasks / Charms'),ids:['LifeFlask','ManaFlask','UtilityFlask']},
    ];
    const used=new Set<string>();
    for(const group of groups){
      const optionGroup=document.createElement('optgroup');optionGroup.label=group.name;
      for(const id of group.ids)if(classes.has(id)){optionGroup.append(new Option(classes.get(id),id));used.add(id);}
      if(optionGroup.children.length)select.append(optionGroup);
    }
    for(const [id,name]of classes)if(!used.has(id))select.append(new Option(name,id));
    if(classes.has(current))select.value=current;
    this.categorySearch?.refresh();
  }
  populateBases(selected?:string){
    const profiles=this.profiles().filter(p=>this.type==='relic'||p.itemClass===this.el<HTMLSelectElement>('.affix-class').value);
    const ids=[...new Set(profiles.flatMap(p=>p.bases))];
    const options=ids.map(id=>{const b=this.index.bases[id];return {id,name:this.label(b.name,b.engName)+(this.type==='relic'?` (${b.width}×${b.height})`:''),search:[b.name,b.engName].join(' ')};})
      .sort((a,b)=>a.name.localeCompare(b.name,currentLanguage));
    const select=this.el<HTMLSelectElement>('.affix-base');select.replaceChildren();
    const group=document.createElement('optgroup');group.label=this.label('ベースカテゴリー','Base categories');
    const groupedProfiles=profiles.map(profile=>({profile,attributes:[...new Set((profile.variants||[]).map(v=>equipmentAttributesFromTags(v.tags)))]}))
      .filter(item=>item.attributes.length===1&&item.attributes[0])
      .sort((a,b)=>equipmentArmourAttributes.indexOf(a.attributes[0])-equipmentArmourAttributes.indexOf(b.attributes[0]));
    if(this.type==='item')for(const {profile,attributes} of groupedProfiles){
      const option=new Option(equipmentAttributeLabel(attributes[0],currentLanguage),'group:'+profile.id);
      option.dataset.searchText=equipmentAttributeSearch(attributes[0]);group.append(option);
    }
    if(group.children.length)select.append(group);
    const named=document.createElement('optgroup');named.label=this.label(this.type==='item'?'装備名':'レリック名',this.type==='item'?'Equipment names':'Relic names');
    named.append(...options.map(b=>{const option=new Option(b.name,b.id);option.dataset.searchText=b.search;return option;}));select.append(named);
    if([...select.options].some(option=>option.value===selected))select.value=selected;
    this.categorySearch?.refresh();
    this.baseSearch.refresh();
  }
  async loadBase(restore?:string[]){
    this.closeModal();
    const base=this.el<HTMLSelectElement>('.affix-base').value;
    refreshRegexSourceLink();
    const profile=this.profileForBase(base);if(!profile)return;
    this.base=base;
    if(this.profileId===profile.id){this.updateOutput();return;}
    const request=++this.request;this.rows=[];this.selected.clear();this.profileId='';
    this.render();this.updateOutput(false);this.el('.affix-status').textContent='MODを読み込み中…';
    try{
      const response=await fetch(profile.file);if(!response.ok)throw Error();
      const data:AffixData=await response.json();if(request!==this.request)return;
      this.profileId=profile.id;
      this.rows=(['prefix','suffix'] as const).flatMap(kind=>Object.entries(data.mods[kind]||{}).flatMap(([family,rows])=>rows.map(row=>({...row,family,generation_type:kind})))) as Poe2AffixEntry[];
      this.selected=new Set(Array.isArray(restore)?restore.filter(key=>this.rows.some(m=>m.key===key)):[]);
      this.trimSelection();this.render();this.updateOutput();
    }catch(error){if(request===this.request)this.el('.affix-status').textContent='MODを取得できませんでした。別のベースを選ぶか再読み込みしてください。';}
  }
  eligible(){
    const level=Number(this.el<HTMLInputElement>('.affix-level').value);
    return this.rows.filter(m=>!level||(m.required_level<=level&&(!m.max_level||level<=m.max_level)));
  }
  trimSelection(){const allowed=new Set(this.eligible().map(m=>m.key));this.selected=new Set([...this.selected].filter(key=>allowed.has(key)));}
  regex(language=currentLanguage){return poe2AffixRegex(this.rows.filter(m=>this.selected.has(m.key)),language);}
  render(){
    const search=this.el<HTMLInputElement>('.affix-search').value.toLowerCase();
    const available=this.eligible();
    this.el('.affix-status').textContent=this.rows.length?`${available.length}件の接辞 / ${this.selected.size}件を選択`:'';
    for(const kind of ['prefix','suffix']){
      const host=this.el('.affix-'+kind);host.replaceChildren();const groups=new Map<string,Poe2AffixEntry[]>();
      for(const mod of available.filter(m=>m.generation_type===kind)){
        const rows=groups.get(mod.family)||[];rows.push(mod);groups.set(mod.family,rows);
      }
      const ordered=[...groups].filter(([family,rows])=>!search||rows.some(mod=>[mod.name,mod.engName,mod.text,mod.engText,family].join(' ').toLowerCase().includes(search)))
        .sort((a,b)=>Number(b[1].some(m=>this.selected.has(m.key)))-Number(a[1].some(m=>this.selected.has(m.key))));
      for(const [family,rows]of ordered){
        rows.sort((a,b)=>b.required_level-a.required_level||a.key.localeCompare(b.key));
        const card=document.createElement('div');card.className='mod-group-item '+kind;card.dataset.groupKey=family;
        card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-haspopup','dialog');
        const header=document.createElement('div');header.className='mod-group-header';
        const title=document.createElement('span');title.textContent=this.label(rows[0].text,rows[0].engText);
        const count=document.createElement('span');count.className='mod-group-count';count.textContent=`${rows.filter(m=>this.selected.has(m.key)).length}/${rows.length}`;
        header.append(title,count);
        card.append(header);card.classList.toggle('selected',rows.some(m=>this.selected.has(m.key)));
        card.addEventListener('click',()=>this.openModal(rows));
        card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();this.openModal(rows);}});
        host.append(card);
      }
      if(!ordered.length){const empty=document.createElement('p');empty.textContent='一致するMODはありません';host.append(empty);}
    }
  }
  createModal(){
    this.modal=document.createElement('dialog');this.modal.className='affix-group-dialog';this.modal.id=this.type+'AffixGroupModal';
    this.modal.setAttribute('aria-labelledby',this.type+'AffixModalTitle');
    this.modal.innerHTML=`<div class="modal-content"><div class="modal-header"><h3 id="${this.type}AffixModalTitle"></h3><button type="button" class="modal-close" aria-label="閉じる">&times;</button></div>
      <div class="modal-mod-list-container"></div><div class="modal-footer"><button type="button" data-modal-action="apply">適用</button><button type="button" data-modal-action="cancel" class="affix-modal-cancel">キャンセル</button></div></div>`;
    this.modal.querySelector('.modal-close').addEventListener('click',()=>this.closeModal());
    this.modal.querySelector('[data-modal-action="cancel"]').addEventListener('click',()=>this.closeModal());
    this.modal.querySelector('[data-modal-action="apply"]').addEventListener('click',()=>{
      const family=this.modalRows[0]?.family;
      this.modalRows.forEach(mod=>this.selected.delete(mod.key));this.modalSelected.forEach(key=>this.selected.add(key));
      this.closeModal();this.render();this.updateOutput();
      [...this.root.querySelectorAll<HTMLElement>('.mod-group-item')].find(card=>card.dataset.groupKey===family)?.focus();
    });
    this.modal.addEventListener('cancel',event=>{event.preventDefault();this.closeModal();});
    this.modal.addEventListener('click',event=>{if(event.target===this.modal)this.closeModal();});
    document.body.append(this.modal);
  }
  openModal(rows:Poe2AffixEntry[]){
    this.modalRows=rows;this.modalSelected=new Set(rows.filter(mod=>this.selected.has(mod.key)).map(mod=>mod.key));
    this.renderModal();if(!this.modal.open)this.modal.showModal();
  }
  renderModal(){
    if(!this.modalRows.length)return;
    const first=this.modalRows[0],heading=this.modal.querySelector('h3');
    heading.textContent=this.label(first.text,first.engText)+` (${first.generation_type==='prefix'?'Prefix':'Suffix'})`;
    heading.className=first.generation_type==='prefix'?'modal-title-prefix':'modal-title-suffix';
    const list=this.modal.querySelector('.modal-mod-list-container');list.replaceChildren();
    for(const mod of this.modalRows){
      const row=document.createElement('label');row.className='modal-mod-item';
      const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=this.modalSelected.has(mod.key);checkbox.dataset.modId=mod.key;
      checkbox.addEventListener('change',()=>{if(checkbox.checked)this.modalSelected.add(mod.key);else this.modalSelected.delete(mod.key);});
      const info=document.createElement('div');info.className='modal-mod-info';
      const copy=document.createElement('div');copy.className='affix-modal-copy';
      const name=document.createElement('div');name.className='modal-mod-name';name.textContent=this.label(mod.name,mod.engName);
      const effect=document.createElement('div');effect.className='modal-mod-desc';effect.textContent=this.label(mod.text,mod.engText);
      copy.append(name,effect);info.append(copy);
      const level=document.createElement('span');level.className='modal-mod-tier';level.textContent=`Lv${mod.required_level}`;
      row.append(checkbox,info,level);list.append(row);
    }
  }
  closeModal(){if(this.modal?.open)this.modal.close();this.modalRows=[];this.modalSelected.clear();}
  updateOutput(persist=true){
    const regex=this.regex();this.el('.affix-output').textContent=regex||this.label('接辞を選択してください','Select affixes');
    this.el('.affix-count').textContent=`${regex.length} / 250 ${this.label('文字','characters')}`;
    if(regex.length>250)this.el('.affix-count').textContent+=this.label('（上限超過）',' (over limit)');
    this.el('.affix-count').classList.toggle('affix-over-limit',regex.length>250);
    if(this.rows.length)this.el('.affix-status').textContent=`${this.eligible().length}件の接辞 / ${this.selected.size}件を選択`;
    if(persist&&this.profileId)writeStoredJson('poe2_'+this.type+'AffixState',{base:this.base,mods:[...this.selected],level:this.el<HTMLInputElement>('.affix-level').value});
  }
  refreshLanguage(){if(!this.index)return;this.populateClasses();this.populateBases(this.base);this.render();if(this.modal.open)this.renderModal();this.updateOutput(false);}
  updatePresets(){
    const select=this.el<HTMLSelectElement>('.affix-presets-list'),previous=select.value;
    select.replaceChildren(new Option('-- プロファイル選択 --',''),...Object.keys(readStoredJson('poe2_'+this.type+'Profiles')).sort().map(name=>new Option(name,name)));
    select.value=previous;
  }
  save(){
    const name=this.el<HTMLInputElement>('.affix-preset-name').value.trim();
    if(!name||!this.profileId||!this.selected.size){showNotification('名前と接辞を選択してください。',true);return;}
    const key='poe2_'+this.type+'Profiles',profiles=readStoredJson(key);
    Object.defineProperty(profiles,name,{value:{mods:[...this.selected],settings:{base:this.base,level:this.el<HTMLInputElement>('.affix-level').value,regexJa:this.regex('ja'),regexEn:this.regex('en')},timestamp:Date.now()},enumerable:true,configurable:true,writable:true});
    if(!writeStoredJson(key,profiles))return;this.updatePresets();this.el<HTMLSelectElement>('.affix-presets-list').value=name;updateSavedRegexDisplay();showNotification('保存しました。');
  }
  async loadNamed(name:string){
    const profile=readStoredJson('poe2_'+this.type+'Profiles')[name];if(!profile)return;
    await this.ensure();if(!this.index)return;
    const base=profile.settings?.base,target=this.profileForBase(base);
    if(!target){showNotification('保存したベースが見つかりません。',true);return;}
    this.el<HTMLInputElement>('.affix-preset-name').value=name;
    this.baseSearch.input.value='';
    this.el<HTMLSelectElement>('.affix-class').value=target.itemClass;this.populateBases(base);
    this.el<HTMLInputElement>('.affix-level').value=profile.settings.level||'';
    this.profileId='';await this.loadBase(profile.mods);
  }
  delete(){const name=this.el<HTMLSelectElement>('.affix-presets-list').value;if(!name)return;
    const key='poe2_'+this.type+'Profiles',profiles=readStoredJson(key);delete profiles[name];
    if(writeStoredJson(key,profiles)){this.updatePresets();updateSavedRegexDisplay();}
  }
}
function refreshPoe2AffixLanguage(){for(const page of poe2AffixPages.values())page.refreshLanguage();}
document.addEventListener('DOMContentLoaded',()=>{
  for(const type of ['item','relic'] as const)if(document.getElementById(type+'AffixPage'))poe2AffixPages.set(type,new Poe2AffixPage(type));
  const open=()=>{const type=location.hash.slice(1);if(poe2AffixPages.has(type))void poe2AffixPages.get(type).ensure();};
  document.querySelectorAll<HTMLElement>('#sideMenu [data-tab="itemContent"],#sideMenu [data-tab="relicContent"]').forEach(link=>link.addEventListener('click',()=>{void poe2AffixPages.get(link.dataset.tab.replace('Content','')).ensure();}));
  window.addEventListener('hashchange',open);open();
});
