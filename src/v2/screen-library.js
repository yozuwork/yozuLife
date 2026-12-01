import { mountTagSelect } from './tag-select.js';
import { createWorkPage, mountWatchLinks, webLink } from './work-page.js';
﻿import { storage } from './cloud-storage.js';
import { escapeHTML as esc, confirmDialog, notify } from './ui.js';
import { prepareImage } from './appearance.js';
import { validCover, coverPosition, coverFit, dragCover } from './section-cover.js';
import './screen-library.css';
const KEY = 'yozulife:screen-library:v1';
const types = ['電影','影集','短片'];
let data = {works:[],tags:[],countries:[]};
try {
  const saved = JSON.parse(storage.getItem(KEY) || 'null');
  if (saved && Array.isArray(saved.works) && Array.isArray(saved.tags)) data = {...saved,countries:Array.isArray(saved.countries)?saved.countries:[],works:saved.works.map(w=>({...w,countries:Array.isArray(w.countries)?w.countries:[]}))};
} catch {}
function persist(next) {
  try { storage.setItem(KEY, JSON.stringify(next)); data = next; return true; }
  catch { notify('無法儲存，請確認同步狀態與瀏覽器空間。', true); return false; }
}
export function renderScreenLibrary(root) {
  let type = '電影', query = '', tag = '', country = '', density = 'small', watching = false;
  try { const saved=localStorage.getItem('yozulife:screen-density'); if(['small','medium','large'].includes(saved))density=saved; } catch {}
  const draw = () => {
    if(tag && !data.tags.includes(tag))tag='';
    if(country && !data.countries.includes(country))country='';
    const list = data.works.filter(w => w.type === type && (!watching || w.status==='觀看中') && (!country || w.countries?.includes(country)) && (!tag || w.tags.includes(tag)) && [w.title,w.note,...(w.countries||[]),...w.tags,...(w.related || []).map(id=>data.works.find(w=>w.id===id)?.title || '')].join(' ').toLowerCase().includes(query.toLowerCase()));
    root.dataset.density=density;
    root.innerHTML = `<div class="screen-heading"><div><h3>我的作品收藏</h3></div><button data-add>＋ 新增作品</button></div><nav class="screen-tabs" aria-label="作品分區">${types.map(t=>`<button data-type="${t}" aria-pressed="${t===type}">${t} <small>${data.works.filter(w=>w.type===t).length}</small></button>`).join('')}</nav><div class="screen-status-filters" role="group" aria-label="觀看狀態篩選"><button type="button" data-watching="all" aria-pressed="${!watching}">全部</button><button type="button" data-watching="active" aria-pressed="${watching}">正在追</button></div><div class="screen-filters"><input type="search" aria-label="搜尋作品" placeholder="搜尋作品、題材、關聯作品…" value="${esc(query)}"><select aria-label="篩選題材"><option value="">全部題材</option>${data.tags.map(t=>`<option ${tag===t?'selected':''}>${esc(t)}</option>`).join('')}</select><select data-country-filter aria-label="篩選國家"><option value="">全部國家</option>${data.countries.map(c=>`<option ${country===c?'selected':''}>${esc(c)}</option>`).join('')}</select><button data-countries>管理國家類別</button><button data-tags>管理共用題材</button></div><label class="screen-density">卡片大小 <select data-density aria-label="卡片大小"><option value="small">緊密</option><option value="medium">適中</option><option value="large">寬鬆</option></select></label><div class="screen-grid">${list.map(w=>`<article class="screen-card"><button class="screen-poster" data-edit="${esc(w.id)}" aria-label="編輯 ${esc(w.title)}">${validCover(w.cover)?`<img src="${esc(validCover(w.cover))}" alt="" loading="lazy" style="object-fit:${coverFit(w.coverFit)};object-position:${coverPosition(w.coverX)}% ${coverPosition(w.coverY)}%">`:'<i class="bi bi-film"></i>'}<span>${esc(w.status)}</span></button><h3><button data-edit="${esc(w.id)}">${esc(w.title)}</button></h3><p>${esc(w.current || 0)} / ${esc(w.total || '—')} 集</p><div class="screen-work-countries">${(w.countries||[]).map(c=>`<button data-country="${esc(c)}">${esc(c)}</button>`).join('')}</div><div class="screen-work-tags">${w.tags.map(t=>`<button data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div>${w.watchLinks?.some(link=>webLink(link.url))?`<div class="screen-watch-links">${w.watchLinks.filter(link=>webLink(link.url)).map(link=>`<a href="${esc(webLink(link.url))}" target="_blank" rel="noopener noreferrer">${esc(link.label||'前往觀看')} ?</a>`).join('')}</div>`:''}${w.related?.length?`<div class="screen-related">關聯作品：${w.related.map(id=>{const related=data.works.find(item=>item.id===id);return related?`<button data-edit="${esc(id)}">${esc(related.title)} · ${esc(related.type)}</button>`:'';}).join('')}</div>`:''}</article>`).join('') || '<p class="screen-empty">還沒有符合的作品，新增一部喜歡的故事吧。</p>'}</div>`;
    root.querySelector('.screen-heading').after(root.querySelector('.screen-filters'));
    root.querySelectorAll('[data-watching]').forEach(button=>button.onclick=()=>{watching=button.dataset.watching==='active';draw();});
    root.querySelector('[data-density]').value=density;
    root.querySelector('[data-density]').onchange=event=>{density=event.target.value;try{localStorage.setItem('yozulife:screen-density',density);}catch{}draw();};
    root.querySelector('[type=search]').oninput = event => { const input=event.target; query=input.value; const position=input.selectionStart; draw(); const next=root.querySelector('[type=search]'); next.focus(); if(position!==null)try{next.setSelectionRange(position,position);}catch{} };
    root.querySelector('select').onchange = event => {tag=event.target.value;draw();};
    root.querySelectorAll('[data-type]').forEach(button=>button.onclick=()=>{type=button.dataset.type;draw();});
    root.querySelectorAll('[data-edit]').forEach(button=>button.onclick=()=>edit(data.works.find(w=>w.id===button.dataset.edit),type,draw));
    root.querySelectorAll('[data-tag]').forEach(button=>button.onclick=()=>{tag=button.dataset.tag;draw();});
    root.querySelector('[data-add]').onclick=()=>edit(null,type,draw);
    root.querySelector('[data-tags]').onclick=()=>manageTags(draw);
    root.querySelector('[data-countries]').onclick=()=>manageTags(draw,'countries');
    root.querySelector('[data-country-filter]').onchange=event=>{country=event.target.value;draw();};
    root.querySelectorAll('[data-country]').forEach(button=>button.onclick=()=>{country=button.dataset.country;draw();});
  };
  draw();
}
function makeDialog(title, content) {
  const dialog=document.createElement('dialog'); dialog.className='screen-dialog';
  const previous=document.activeElement;
  dialog.innerHTML=`<form><h2>${title}</h2>${content}<p class="screen-error" role="status"></p><div class="dialog-actions"><button type="button" data-cancel>取消</button><button type="submit">儲存</button></div></form>`;
  dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();if(previous?.isConnected)previous.focus();};
  document.body.append(dialog);dialog.showModal();return dialog;
}
function edit(existing, type, draw) {
  const w=existing || {title:'',type,tags:[],countries:[],related:[],status:'想看',current:0,total:'',note:'',cover:'',coverX:50,coverY:50};
  const dialog=createWorkPage(existing?'編輯作品':'新增作品',`<div class="screen-edit-cover" tabindex="0" aria-label="封面預覽，可貼上圖片"><img alt="封面預覽"><span>上傳、貼上圖片或拖曳調整封面</span></div><label>封面圖片<input name="file" type="file" accept="image/jpeg,image/png,image/webp"></label><label>封面網址<input name="coverUrl" type="url" placeholder="https://…"></label><label>封面顯示<select name="fit"><option value="cover">填滿裁切</option><option value="contain">完整顯示</option></select></label><button type="button" data-clear>移除封面</button><label>水平位置<input name="x" type="range" min="0" max="100" value="${coverPosition(w.coverX)}"></label><label>垂直位置<input name="y" type="range" min="0" max="100" value="${coverPosition(w.coverY)}"></label><label>作品名稱<input name="title" required maxlength="160" value="${esc(w.title)}"></label><label>分區<select name="type">${types.map(t=>`<option ${w.type===t?'selected':''}>${t}</option>`).join('')}</select></label><label>觀看狀態<select name="status">${['想看','觀看中','已看完','暫停','棄追'].map(s=>`<option ${s===w.status?'selected':''}>${s}</option>`).join('')}</select></label><div class="screen-progress"><label>目前集數<input name="current" type="number" min="0" step="1" value="${esc(w.current)}"></label><label>總集數<input name="total" type="number" min="0" step="1" value="${esc(w.total)}"></label></div><fieldset><legend>國家類別（可複選）</legend>${data.countries.map(c=>`<label class="screen-check"><input type="checkbox" name="countries" value="${esc(c)}" ${w.countries?.includes(c)?'checked':''}>${esc(c)}</label>`).join('')}<label>新增國家（以逗號分隔）<input name="newCountries" placeholder="例如：台灣、日本"></label></fieldset><fieldset><legend>共用題材</legend>${data.tags.map(t=>`<label class="screen-check"><input type="checkbox" name="tags" value="${esc(t)}" ${w.tags.includes(t)?'checked':''}>${esc(t)}</label>`).join('')}<label>新增題材（以逗號分隔）<input name="newTags" placeholder="例如：科幻、冒險"></label></fieldset><fieldset><legend>關聯作品（共用電影、影集與短片）</legend>${data.works.filter(item=>item.id!==w.id).map(item=>`<label class="screen-check"><input type="checkbox" name="related" value="${esc(item.id)}" ${w.related?.includes(item.id)?'checked':''}>${esc(item.title)} · ${esc(item.type)}</label>`).join('') || '<p>新增其他作品後，即可建立關聯。</p>'}</fieldset><label>心得與備註<textarea name="note" rows="3">${esc(w.note)}</textarea></label>${existing?'<button type="button" data-delete>刪除作品</button>':''}`);
  const form=dialog.querySelector('form'), f=form.elements, message=dialog.querySelector('.screen-error');
  const readTags=mountTagSelect(dialog,{name:'tags',options:data.tags,selected:w.tags,label:'題材'});
  const readCountries=mountTagSelect(dialog,{name:'countries',options:data.countries,selected:w.countries||[],label:'國家'});
  const readWatchLinks=mountWatchLinks(dialog,w.watchLinks);
  const preview=dialog.querySelector('.screen-edit-cover'), image=preview.querySelector('img');
  let cover=validCover(w.cover), busy=false, drag;
  f.fit.value=coverFit(w.coverFit);
  f.fit.onchange=()=>update();
  f.coverUrl.value=cover.startsWith('http')?cover:'';
  function update(){image.style.objectFit=f.fit.value;image.hidden=!cover;if(cover)image.src=cover;else image.removeAttribute('src');image.style.objectPosition=`${f.x.value}% ${f.y.value}%`;}
  f.x.oninput=f.y.oninput=update;
  f.coverUrl.oninput=()=>{cover=validCover(f.coverUrl.value.trim());update();};
  async function applyFile(file){if(!file||busy)return;busy=true;form.querySelectorAll('[type=submit]').forEach(button=>button.disabled=true);message.textContent='處理圖片中…';try{cover=await prepareImage(file,'background');f.coverUrl.value='';f.x.value=f.y.value=50;update();message.textContent='圖片已更新，儲存後生效。';}catch(error){message.textContent=error.message;}finally{busy=false;form.querySelectorAll('[type=submit]').forEach(button=>button.disabled=false);}}
  f.file.onchange=()=>applyFile(f.file.files[0]);
  dialog.onpaste=event=>{const file=[...(event.clipboardData?.items||[])].find(item=>item.type.startsWith('image/'))?.getAsFile();if(file){event.preventDefault();void applyFile(file);return;}if(event.target.matches('input,textarea'))return;const value=validCover(event.clipboardData?.getData('text')?.trim());if(value&&!busy){event.preventDefault();cover=value;f.coverUrl.value=value;update();}};
  preview.onpointerdown=event=>{if(!cover||busy||event.button!==0)return;event.preventDefault();drag={id:event.pointerId,x:Number(f.x.value),y:Number(f.y.value),sx:event.clientX,sy:event.clientY};preview.setPointerCapture(event.pointerId);};
  preview.onpointermove=event=>{if(!drag||drag.id!==event.pointerId)return;const pos=dragCover(image,preview,drag,event.clientX-drag.sx,event.clientY-drag.sy,f.fit.value);f.x.value=pos.x;f.y.value=pos.y;update();};
  preview.onpointerup=preview.onpointercancel=()=>drag=null;
  dialog.querySelector('[data-clear]').onclick=()=>{if(busy)return;cover='';f.coverUrl.value='';update();};
  image.onerror=()=>message.textContent='圖片無法載入，請上傳圖片或更換網址。';
  dialog.querySelector('[data-delete]')?.addEventListener('click',async()=>{if(await confirmDialog({title:'刪除這部作品？',description:w.title})){const works=data.works.filter(item=>item.id!==w.id).map(item=>({...item,related:(item.related||[]).filter(id=>id!==w.id)}));if(persist({...data,works})){dialog.close();draw();}}});
  form.onsubmit=event=>{
    event.preventDefault();if(busy)return;
    let watchLinks;try{watchLinks=readWatchLinks();}catch(error){message.textContent=error.message;return;}
    const title=f.title.value.trim();if(!title){message.textContent='請輸入作品名稱。';return;}
    if(f.coverUrl.value.trim()&&!validCover(f.coverUrl.value.trim())){message.textContent='請輸入有效圖片網址。';return;}
    const tags=readTags(), countries=readCountries();
    const id=w.id||crypto.randomUUID(), related=new FormData(form).getAll('related');
    const record={...w,id,title,watchLinks,type:f.type.value,status:f.status.value,current:Number(f.current.value),total:f.total.value===''?'':Number(f.total.value),note:f.note.value.trim(),tags,countries,related,cover,coverFit:f.fit.value,coverX:Number(f.x.value),coverY:Number(f.y.value)};
    if(record.total!==''&&record.current>record.total){message.textContent='目前集數不能超過總集數。';return;}
    // Keep relationships reciprocal across all three collections.
    const works=data.works.filter(item=>item.id!==id).map(item=>({...item,related:[...new Set([...(item.related||[]).filter(key=>key!==id),...(related.includes(item.id)?[id]:[])])]}));
    works.push(record);
    if(persist({...data,works,tags:[...new Set([...data.tags,...tags])],countries:[...new Set([...data.countries,...countries])]})){dialog.close();draw();}
  };
  update(); f.title.focus();
}
function manageTags(draw, field = 'tags') {
  const label = field==='countries' ? '國家類別' : '共用題材';
  const dialog=makeDialog(`管理${label}`,`<p>電影、影集、短片共用這份清單。改名會一併更新作品；刪除類別會移除作品上的對應分類。</p><div class="screen-tag-rows">${data[field].map((t,i)=>`<label>${label} ${i+1}<input data-old="${esc(t)}" value="${esc(t)}" maxlength="60"></label><button type="button" data-remove-category>刪除</button>`).join('')}</div><label>新增${label}（以逗號分隔）<input name="newTags"></label>`);
  dialog.querySelectorAll('[data-remove-category]').forEach(button=>button.onclick=()=>{const input=button.previousElementSibling.querySelector('input');input.value='';input.disabled=true;button.disabled=true;});
  dialog.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    const mapping=new Map([...dialog.querySelectorAll('[data-old]')].map(input=>[input.dataset.old,input.value.trim()]));
    const added=dialog.querySelector('[name=newTags]').value.split(/[,，、\n]/).map(t=>t.trim()).filter(Boolean);
    const options=[...new Set([...mapping.values(),...added].filter(Boolean))];
    const works=data.works.map(w=>({...w,[field]:[...new Set((w[field]||[]).map(t=>mapping.get(t)??t).filter(Boolean))]}));
    if(persist({...data,works,[field]:options})){dialog.close();draw();}
  };
}
