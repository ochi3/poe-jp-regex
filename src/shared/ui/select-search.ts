/** Search inside the option popup; retain the select for existing profiles/loaders. */
class SelectSearch {
  static nextId=0;
  input:HTMLInputElement;count:HTMLElement;wrapper:HTMLElement;trigger:HTMLButtonElement;
  panel:HTMLElement;list:HTMLElement;options:HTMLOptionElement[]=[];active=-1;
  constructor(public select:HTMLSelectElement,label:string){
    const id='selectSearch'+(++SelectSearch.nextId);
    this.wrapper=document.createElement('div');this.wrapper.className='select-search';select.before(this.wrapper);
    this.trigger=document.createElement('button');this.trigger.type='button';this.trigger.className='select-search-trigger';
    this.trigger.setAttribute('role','combobox');this.trigger.setAttribute('aria-label',label.replace('を検索','を選択'));
    this.trigger.setAttribute('aria-haspopup','listbox');this.trigger.setAttribute('aria-expanded','false');this.trigger.setAttribute('aria-controls',id);
    this.panel=document.createElement('div');this.panel.className='select-search-panel';this.panel.hidden=true;
    this.input=document.createElement('input');this.input.type='search';this.input.className='select-search-input';
    this.input.placeholder=label;this.input.setAttribute('aria-label',label);this.input.setAttribute('aria-controls',id);this.input.autocomplete='off';
    this.list=document.createElement('div');this.list.className='select-search-options';this.list.id=id;this.list.setAttribute('role','listbox');
    this.list.setAttribute('aria-label',label.replace('を検索','の候補'));
    this.count=document.createElement('span');this.count.className='select-search-count';this.count.setAttribute('role','status');
    this.panel.append(this.input,this.count,this.list);this.wrapper.append(select,this.trigger,this.panel);
    select.classList.add('select-search-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
    select.addEventListener('change',()=>this.refresh());
    this.trigger.addEventListener('click',()=>this.panel.hidden?this.open():this.close());
    this.trigger.addEventListener('keydown',event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();this.open();}});
    this.input.addEventListener('input',()=>this.refresh());
    this.input.addEventListener('keydown',event=>{
      if(event.isComposing)return;
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){
        event.preventDefault();if(this.options.length)this.setActive((this.active+(event.key==='ArrowDown'?1:-1)+this.options.length)%this.options.length,true);
      }else if(event.key==='Enter'){event.preventDefault();if(this.options[this.active])this.choose(this.options[this.active]);}
      else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();this.close();}
    });
    document.addEventListener('pointerdown',event=>{if(!this.wrapper.contains(event.target as Node))this.close(false);});
    this.wrapper.addEventListener('focusout',()=>queueMicrotask(()=>{if(!this.wrapper.contains(document.activeElement))this.close(false);}));
    window.addEventListener('resize',()=>this.position());this.refresh();
  }
  open(){
    if(this.trigger.disabled)return;
    this.input.value='';this.refresh();this.panel.hidden=false;this.trigger.setAttribute('aria-expanded','true');
    this.position();this.input.focus({preventScroll:true});this.setActive(this.active,true);
  }
  close(focus=true){
    if(this.panel.hidden)return;
    this.panel.hidden=true;this.trigger.setAttribute('aria-expanded','false');
    if(focus)this.trigger.focus({preventScroll:true});
  }
  position(){
    if(this.panel.hidden)return;
    const rect=this.trigger.getBoundingClientRect(),below=innerHeight-rect.bottom,above=rect.top;
    const width=this.panel.getBoundingClientRect().width;
    this.panel.style.left=(Math.max(12,Math.min(rect.left,innerWidth-width-12))-rect.left)+'px';
    const desired=this.list.scrollHeight+this.input.offsetHeight+this.count.offsetHeight+40;
    const flip=below<desired+12&&above>below;
    this.panel.style.top=flip?'auto':'calc(100% + 6px)';this.panel.style.bottom=flip?'calc(100% + 6px)':'auto';
    this.panel.style.maxHeight=Math.max(100,(flip?above:below)-12)+'px';
  }
  choose(option:HTMLOptionElement){
    this.select.value=option.value;this.close();this.refresh();
    this.select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  setActive(index:number,scroll=false){
    this.active=index;
    const rows=[...this.list.querySelectorAll<HTMLElement>('[role="option"]')];
    rows.forEach((node,i)=>node.classList.toggle('is-active',i===index));
    const item=rows[index];
    if(item){this.input.setAttribute('aria-activedescendant',item.id);if(scroll)item.scrollIntoView({block:'nearest'});}
    else this.input.removeAttribute('aria-activedescendant');
  }
  refresh(reset=false){
    if(reset){this.input.value='';this.close(false);}
    this.trigger.textContent=this.select.selectedOptions[0]?.text||'-- 選択 --';this.trigger.title=this.trigger.textContent;
    this.trigger.disabled=this.select.disabled||![...this.select.options].some(o=>o.value&&!o.disabled);
    const normalize=(value:string)=>value.normalize('NFKC').toLowerCase();
    const words=normalize(this.input.value).trim().split(/\s+/).filter(Boolean);
    this.options=[...this.select.options].filter(option=>{
      const text=normalize([option.text,option.value,option.dataset.searchText||''].join(' '));
      return option.value&&!option.disabled&&words.every(word=>text.includes(word));
    });
    this.list.replaceChildren();
    let lastGroup:Element=null,host=this.list;
    this.options.forEach((option,i)=>{
      const parent=option.parentElement;
      if(parent!==lastGroup){
        lastGroup=parent;host=this.list;
        if(parent.tagName==='OPTGROUP'){
          host=document.createElement('div');host.setAttribute('role','group');host.setAttribute('aria-label',(parent as HTMLOptGroupElement).label);
          const heading=document.createElement('div');heading.className='select-search-group-title';heading.textContent=(parent as HTMLOptGroupElement).label;
          host.append(heading);this.list.append(host);
        }
      }
      const row=document.createElement('div');row.className='select-search-option';row.id=this.list.id+'Option'+i;
      row.setAttribute('role','option');row.setAttribute('aria-selected',String(option.value===this.select.value));row.textContent=option.text;
      row.addEventListener('pointerdown',event=>event.preventDefault());
      row.addEventListener('pointermove',()=>this.setActive(i));row.addEventListener('click',()=>this.choose(option));host.append(row);
    });
    this.count.textContent=this.options.length?`${this.options.length}件`:'該当なし';
    this.setActive(words.length?0:Math.max(0,this.options.findIndex(o=>o.value===this.select.value)));
  }
}
