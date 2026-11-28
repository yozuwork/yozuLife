import { escapeHTML as esc } from './ui.js';
import './tag-select.css';

export function mountTagSelect(dialog, {name, options, selected=[], label}) {
  const legacy=dialog.querySelector(`[name=${name==='countries'?'newCountries':'newTags'}]`).closest('fieldset');
  const legend=legacy.querySelector('legend');
  legacy.replaceChildren(legend);
  const host=document.createElement('div');host.className='tag-select';host.dataset.tagSelect=name;
  const id=`tag-list-${crypto.randomUUID()}`;
  host.innerHTML=`<div class="tag-select-control"><div class="tag-select-chips"></div><button class="tag-select-toggle" type="button" aria-label="選擇${esc(label)}" aria-expanded="false" aria-controls="${id}"><span>選擇或新增${esc(label)}</span><i class="bi bi-chevron-down" aria-hidden="true"></i></button></div><div class="tag-select-popover" hidden><input type="text" role="combobox" aria-label="搜尋或新增${esc(label)}" aria-controls="${id}" aria-expanded="false" aria-autocomplete="list" placeholder="搜尋或輸入新${esc(label)}…" maxlength="60" autocomplete="off"><div class="tag-select-options" id="${id}" role="listbox" aria-label="${esc(label)}選項" aria-multiselectable="true"></div><p>Enter 選取或新增 · Esc 關閉</p></div>`;
  legacy.append(host);
  const chips=host.querySelector('.tag-select-chips'), toggle=host.querySelector('.tag-select-toggle'), panel=host.querySelector('.tag-select-popover'), input=host.querySelector('input'), list=host.querySelector('[role=listbox]');
  const choices=[...new Set([...options,...selected])];const values=new Set(selected);
  let open=false, active=0, matches=[];
  function drawChips(){
    chips.innerHTML=[...values].map(value=>`<span class="tag-select-chip"><span>${esc(value)}</span><button type="button" data-remove-tag="${esc(value)}" aria-label="移除${esc(value)}">×</button><input type="hidden" name="${name}" value="${esc(value)}"></span>`).join('');
    chips.querySelectorAll('[data-remove-tag]').forEach(button=>button.onclick=()=>{values.delete(button.dataset.removeTag);drawChips();drawList();toggle.focus();});
    toggle.querySelector('span').textContent=values.size?'＋ 新增':`選擇或新增${label}`;
  }
  function drawList(){
    const query=input.value.trim();
    matches=choices.filter(value=>value.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(value=>({value,create:false}));
    if(query&&!choices.some(value=>value.toLocaleLowerCase()===query.toLocaleLowerCase()))matches.push({value:query,create:true});
    active=Math.max(0,Math.min(active,matches.length-1));
    list.innerHTML=matches.map((item,i)=>`<button type="button" role="option" id="${id}-${i}" aria-selected="${values.has(item.value)}" data-option="${i}" class="${i===active?'is-active':''}"><span>${item.create?'＋ 建立 ':''}${esc(item.value)}</span><i class="bi bi-${values.has(item.value)?'check2':'plus'}" aria-hidden="true"></i></button>`).join('')||'<div class="tag-select-empty">輸入名稱即可建立新選項</div>';
    if(matches.length)input.setAttribute('aria-activedescendant',`${id}-${active}`);else input.removeAttribute('aria-activedescendant');
    list.querySelectorAll('[data-option]').forEach(button=>button.onclick=()=>choose(Number(button.dataset.option)));
  }
  function choose(index){
    const item=matches[index];if(!item)return;
    if(item.create)choices.push(item.value);
    if(values.has(item.value))values.delete(item.value);else values.add(item.value);
    input.value='';active=0;drawChips();drawList();input.focus();
  }
  function setOpen(next, focus=false){open=next;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));input.setAttribute('aria-expanded',String(open));if(open){input.value='';active=0;drawList();input.focus();}else if(focus)toggle.focus();}
  toggle.onclick=()=>setOpen(!open);
  input.oninput=()=>{active=0;drawList();};
  input.onkeydown=event=>{
    if(event.isComposing)return;
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false,true);return;}
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();active=(active+(event.key==='ArrowDown'?1:-1)+matches.length)%Math.max(1,matches.length);drawList();list.querySelector('.is-active')?.scrollIntoView({block:'nearest'});}
    if(event.key==='Enter'){event.preventDefault();choose(active);}
  };
  host.addEventListener('focusout',event=>{if(!host.contains(event.relatedTarget))setOpen(false);});
  const outside=event=>{if(open&&!host.contains(event.target))setOpen(false);};
  dialog.addEventListener('pointerdown',outside);
  dialog.addEventListener('close',()=>dialog.removeEventListener('pointerdown',outside),{once:true});
  drawChips();drawList();return ()=>[...values];
}
