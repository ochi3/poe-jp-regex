interface SelectionChoice {label: string; kind: string; remove(): void;}
interface SelectionPanel {outputId: string; choices(): SelectionChoice[];}
interface RegexSourceLink {path: string; folder?: boolean; code?: boolean;}
function refreshRegexSourceLink(): void {
  const link = document.getElementById('regexSourceLink') as HTMLAnchorElement;
  if (!link) return;
  const tab = link.closest('.tab-content')?.id;
  const source = tab && getPageRegexSource(tab);
  link.hidden = !source;
  if (!source) {link.removeAttribute('href'); return;}
  link.href = 'https://github.com/ochi3/poe-jp-regex/' + (source.folder ? 'tree' : 'blob') + '/main/' + source.path.split('/').map(encodeURIComponent).join('/');
  link.setAttribute('aria-label', source.code ? 'Regexの処理をGitHubで開く（新しいタブ）' : 'RegexデータをGitHubで開く（新しいタブ）');
  link.title = `表示中のページの${source.code ? '処理' : 'データ'}をGitHubで確認・修正: ${source.path}`;
}
function toolsElement<K extends keyof HTMLElementTagNameMap>(tag: K,text='',className=''): HTMLElementTagNameMap[K] {
  const element=document.createElement(tag);element.textContent=text;if(className)element.className=className;return element;
}
function toolsButton(label: string,action: ()=>void): HTMLButtonElement {
  const button=toolsElement('button',label);button.type='button';button.addEventListener('click',action);return button;
}
function mountProfileBackup(): void {
  const card=document.querySelector('#savedContent .card');if(!card)return;
  const box=toolsElement('details','','site-tools');box.id='profileBackupTools';
  box.append(toolsElement('summary','全プロファイルのバックアップ・復元'));
  box.append(toolsElement('p','このサイト・ブラウザーに保存されたPoE1／PoE2の全カテゴリをまとめて書き出します。復元は追加方式で、同名は別名にして既存の内容を残します。'));
  const status=toolsElement('p');status.setAttribute('role','status');
  const actions=toolsElement('div','','site-tools-actions');
  const recovery=toolsButton('復元前のバックアップを書き出す',()=>{
    try {const raw=readStoredText(PROFILE_RECOVERY_KEY);if(!raw)throw Error('復元前のバックアップはありません。');downloadProfileBackup(validateProfileBackup(JSON.parse(raw)),'poe-profiles-before-restore.json');}
    catch(error){status.textContent=error.message;}
  });
  recovery.disabled=!readStoredText(PROFILE_RECOVERY_KEY);
  actions.append(toolsButton('全プロファイルを書き出す',()=>{
    try {const backup=createProfileBackup();downloadProfileBackup(backup,'poe-profiles-'+new Date().toISOString().slice(0,10)+'.json');status.textContent='バックアップを書き出しました。';}
    catch(error){status.textContent='書き出しできません: '+error.message;}
  }),recovery);
  const fileLabel=toolsElement('label','復元するJSONファイル');fileLabel.htmlFor='profileBackupFile';
  const file=toolsElement('input');file.type='file';file.accept='.json,application/json';file.id='profileBackupFile';
  let pending: ProfileBackup=null;
  let fileRevision=0;
  const restore=toolsButton('確認した内容を追加で復元',()=>{
    if(!pending)return;
    try {const result=restoreProfileBackup(pending);status.textContent=`${result.count}件を復元しました（同名の別名保存 ${result.renamed}件）。再読み込みで反映されます。`;pending=null;restore.disabled=true;recovery.disabled=!readStoredText(PROFILE_RECOVERY_KEY);reload.hidden=false;}
    catch(error){status.textContent='復元できません。元のプロファイルは保持しています: '+error.message;}
  });
  restore.disabled=true;
  const reload=toolsButton('再読み込みして反映',()=>location.reload());reload.hidden=true;
  file.addEventListener('change',async()=>{
    const current=++fileRevision;
    pending=null;restore.disabled=true;
    try {
      const selected=file.files?.[0];if(!selected)return;
      if(selected.size>10*1024*1024)throw Error('ファイルは10MB以内にしてください。');
      const contents=await selected.text();
      if(current!==fileRevision)return;
      pending=validateProfileBackup(JSON.parse(contents));
      const summaries=Object.entries(pending.profiles).map(([key,profiles])=>`${key}: ${Object.keys(profiles).length}件`);
      status.textContent='内容を検証しました。'+summaries.join(' / ');restore.disabled=false;
    }catch(error){status.textContent='ファイルを読み込めません: '+error.message;}
  });
  box.append(actions,fileLabel,file,restore,reload,status);card.insertBefore(box,card.querySelector('#savedRegexList'));
}
let siteDataStatus: any=null;
function renderDataStatus(): void {
  const status=document.getElementById('dataStatusTools');if(!status||!siteDataStatus)return;
  const tab=document.getElementById('siteUtilities')?.closest('.tab-content')?.id||'mapContent';
  const category=tab.replace(/Content$/,'').toLowerCase();
  const info=siteDataStatus.categories?.[category]||(['saved','link','changelog'].includes(category)?siteDataStatus:null);
  const date=(value: string)=>{const parsed=new Date(value);return value&&!Number.isNaN(parsed.getTime())?[String(parsed.getFullYear()).slice(-2),String(parsed.getMonth()+1).padStart(2,'0'),String(parsed.getDate()).padStart(2,'0')].join('/'):'未記録';};
  status.textContent=`Modデータ更新: ${date(info?.mods?.updatedAt)} / 価格データ更新: ${info?.prices?date(info.prices.updatedAt):'対象データなし'}`;
  status.title=`表示中のRegexカテゴリの更新日です。対応ゲームバージョン: ${siteDataStatus.gameVersion||'未登録'}。${siteDataStatus.versionNote||''}`;
}
function mountDataStatus(container: HTMLElement): void {
  const status=toolsElement('p','更新情報を読み込み中…');status.id='dataStatusTools';status.setAttribute('role','status');container.append(status);
  const game=siteGame();
  fetch('data/status.json').then(response=>{if(!response.ok)throw Error();return response.json();}).then(data=>{
    const info=data.games?.[game];if(!info)throw Error();
    siteDataStatus=info;renderDataStatus();
  }).catch(()=>{status.textContent='データ更新情報を取得できません。';});
}
function mountSelectedConditions(): void {
  for(const panel of selectionPanels()) {
    const output=document.getElementById(panel.outputId);if(!output)continue;
    const selected=toolsElement('span','','selected-conditions');
    const dialog=toolsElement('dialog','','selection-dialog');dialog.id=panel.outputId+'SelectedDialog';
    const title=toolsElement('h2','選択中');title.id=dialog.id+'Title';dialog.setAttribute('aria-labelledby',title.id);
    const list=toolsElement('ul','','selected-condition-list');
    const heading=toolsButton('選択中（0件）',()=>dialog.showModal());
    heading.setAttribute('aria-haspopup','dialog');heading.setAttribute('aria-expanded','false');heading.setAttribute('aria-controls',dialog.id);
    heading.addEventListener('click',()=>heading.setAttribute('aria-expanded','true'));
    dialog.addEventListener('close',()=>heading.setAttribute('aria-expanded','false'));
    dialog.addEventListener('click',event=>{const bounds=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom))dialog.close();});
    const close=toolsButton('閉じる',()=>dialog.close());
    const header=toolsElement('div','','selection-dialog-header');header.append(title,close);dialog.append(header,list);document.body.append(dialog);
    selected.append(heading);
    const reset=Array.from(output.closest('.card')?.querySelectorAll('button')||[]).find(button=>button.textContent.trim()==='リセット');
    if(reset)reset.before(selected);else output.after(selected);
    const render=()=>{
      const choices=panel.choices();heading.textContent=`選択中（${choices.length}件）`;list.replaceChildren();
      title.textContent=`選択中（${choices.length}件）`;
      if(!choices.length){list.append(toolsElement('li','選択なし'));return;}
      for(const choice of choices) {
        const row=toolsElement('li','','selected-condition-row');row.dataset.kind=choice.kind;
        row.append(toolsElement('span',`${choice.kind}: ${choice.label}`));
        const button=toolsButton('解除',()=>{choice.remove();render();close.focus();});
        button.className='selected-condition';button.setAttribute('aria-label',`${choice.kind}: ${choice.label} を解除`);row.append(button);list.append(row);
      }
    };
    new MutationObserver(render).observe(output,{childList:true,subtree:true,characterData:true});render();
  }
}
function positionSiteUtilities(tabId?: string): void {
  const tools=document.getElementById('siteUtilities');if(!tools)return;
  const tab=tabId?document.getElementById(tabId):Array.from(document.querySelectorAll<HTMLElement>('.tab-content')).find(element=>element.style.display==='block');
  const card=tab?.querySelector<HTMLElement>('.card');if(!card)return;
  let header=card.querySelector<HTMLElement>(':scope > .main-card-heading');
  if(!header){
    header=toolsElement('div','','main-card-heading');
    const title=card.querySelector(':scope > h2');
    if(title){card.insertBefore(header,title);header.append(title);}else card.prepend(header);
  }
  header.append(tools);
  refreshRegexSourceLink();
  renderDataStatus();
}
function initSiteTools(): void {
  const area=document.getElementById('contentArea');if(!area)return;
  const tools=toolsElement('div','','site-utilities');tools.id='siteUtilities';
  mountDataStatus(tools);
  const source=toolsElement('a','','regex-source-link');source.id='regexSourceLink';source.target='_blank';source.rel='noopener noreferrer';source.hidden=true;tools.append(source);
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 16 16');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('fill','currentColor');
  path.setAttribute('d','M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z');icon.append(path);source.append(icon);
  const language=document.getElementById('globalLangToggleContainer');
  if(language){language.removeAttribute('style');tools.append(language);}
  area.prepend(tools);
  area.addEventListener('change',refreshRegexSourceLink);
  positionSiteUtilities();
  mountProfileBackup();mountSelectedConditions();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initSiteTools);else initSiteTools();
