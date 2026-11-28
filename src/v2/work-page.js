import { escapeHTML as esc } from './ui.js';
import './work-page.css';

export function webLink(value) {
  try { const url=new URL(String(value).trim()); return ['https:','http:'].includes(url.protocol)?url.href:''; }
  catch { return ''; }
}

// Shared full-screen work editor for movies, series and short films.
export function createWorkPage(title, content) {
  const previous=document.activeElement;
  const dialog=document.createElement('dialog'); dialog.className='screen-dialog work-page';
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML=`<form><header class="work-topbar"><button type="button" data-cancel aria-label="關閉作品頁"><i class="bi bi-arrow-left"></i></button><div><span>YOZULIFE / THE PRIVATE COLLECTION</span><h2>${esc(title)}</h2></div><span class="work-mode">作品編輯</span><button class="work-save" type="submit">儲存作品 <span aria-hidden="true">↗</span></button></header><main class="work-layout"><aside class="work-art"><div class="work-section-heading"><span>01 / ARTWORK</span><h3>故事的第一眼</h3></div><div class="work-art-content"></div></aside><div class="work-information"><div class="work-section-heading"><span>02 / YOUR STORY</span><h3>把喜歡的故事，收藏成日常。</h3></div><div class="work-fields">${content}</div><p class="screen-error" role="status" aria-live="polite"></p></div></main><footer class="work-footer"><span>每個故事，都值得留下自己的註記。</span><button type="button" data-bottom-cancel>取消編輯</button><button class="work-save" type="submit">儲存作品 ↗</button></footer></form>`;
  const fields=dialog.querySelector('.work-fields'), art=dialog.querySelector('.work-art-content');
  art.append(fields.querySelector('.screen-edit-cover'));
  art.append(fields.querySelector('[name=file]').closest('label'));
  const options=document.createElement('details');options.className='work-cover-options';
  options.innerHTML='<summary>調整封面與顯示 <span aria-hidden="true">＋</span></summary>';
  for(const name of ['coverUrl','fit'])options.append(fields.querySelector(`[name=${name}]`).closest('label'));
  options.append(fields.querySelector('[data-clear]'));
  const positions=document.createElement('div');positions.className='work-position-controls';
  for(const name of ['x','y'])positions.append(fields.querySelector(`[name=${name}]`).closest('label'));
  options.append(positions);art.append(options);
  const basic=document.createElement('section'); basic.className='work-basics';
  for(const name of ['title','type','status'])basic.append(fields.querySelector(`[name=${name}]`).closest('label'));
  basic.append(fields.querySelector('.screen-progress'));fields.prepend(basic);
  dialog.querySelectorAll('[data-cancel],[data-bottom-cancel]').forEach(button=>button.onclick=()=>dialog.close());
  dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus();},{once:true});
  document.body.append(dialog);dialog.showModal();return dialog;
}

export function mountWatchLinks(dialog, initial=[]) {
  const section=document.createElement('section');section.className='work-watch-section';
  section.innerHTML='<div class="work-watch-heading"><div><span>WATCH ANYWHERE</span><h3>觀看連結</h3></div><button type="button" data-add-watch>＋ 新增網址</button></div><p>為每個平台留下入口，也可以記下不同季或集數的連結。</p><div class="work-watch-rows"></div>';
  const note=dialog.querySelector('[name=note]').closest('label'); note.before(section);
  const rows=section.querySelector('.work-watch-rows');
  function add(link={}) {
    const row=document.createElement('div');row.className='work-watch-row';
    row.innerHTML=`<label>平台或名稱<input data-watch-label maxlength="100" placeholder="例如：Netflix・第一季" value="${esc(link.label||'')}"></label><label>觀看網址<input data-watch-url type="url" placeholder="https://…" value="${esc(link.url||'')}"></label><a class="work-link-open" aria-label="開啟觀看網址" target="_blank" rel="noopener noreferrer">↗</a><button type="button" data-remove-watch aria-label="刪除此觀看網址"><i class="bi bi-trash3"></i></button>`;
    const input=row.querySelector('[data-watch-url]'), open=row.querySelector('a');
    const update=()=>{const href=webLink(input.value);if(href){open.href=href;open.removeAttribute('aria-disabled');}else{open.removeAttribute('href');open.setAttribute('aria-disabled','true');}};
    input.oninput=()=>{input.setCustomValidity('');update();};
    row.querySelector('[data-remove-watch]').onclick=()=>{const next=row.nextElementSibling||row.previousElementSibling;row.remove();(next?.querySelector('input')||section.querySelector('[data-add-watch]')).focus();};
    rows.append(row);update();return row;
  }
  for(const link of Array.isArray(initial)?initial:[])add(link);
  section.querySelector('[data-add-watch]').onclick=()=>add().querySelector('input').focus();
  return () => [...rows.children].flatMap(row=>{
    const label=row.querySelector('[data-watch-label]').value.trim(), input=row.querySelector('[data-watch-url]'), raw=input.value.trim();
    if(!raw&&!label)return [];
    const url=webLink(raw);
    if(!url){input.setCustomValidity('請填寫有效的 http 或 https 觀看網址。');input.reportValidity();throw new Error('請檢查觀看網址。');}
    return [{label:label||new URL(url).hostname,url}];
  });
}
