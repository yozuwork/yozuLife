import { storage } from './cloud-storage.js';
import { createDialog, confirmDialog, escapeHTML as esc, notify } from './ui.js';
import { collectionMedia } from './collection-card.js';

const KEY = 'yozulife:subscriptions:v1';
const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Taipei'}).format(new Date());
const groups = ['全部','訂閱中','已退訂・仍可用','已到期'];
const status = (row, day) => !row.cancelled ? groups[1] : row.date >= day ? groups[2] : groups[3];

function editor(row, commit) {
  const form = document.createElement('form');
  form.className = 'pocket sub-form';
  form.innerHTML = `<label>服務名稱<input name="title" required maxlength="100" placeholder="例如 ChatGPT Plus"></label>
    <label>創作者或平台（選填）<input name="provider" maxlength="100"></label>
    <label>服務或管理網址（選填）<input name="url" type="url" placeholder="https://"></label>
    <label>費用與週期（選填）<input name="fee" maxlength="80" placeholder="例如 US$20／月"></label>
    <label>訂閱狀態<select name="state"><option value="active">訂閱中</option><option value="cancelled">已退訂</option></select></label>
    <label><span data-date-label></span><input name="date" type="date"></label>
    <p role="alert"></p><button type="submit" class="yl-button">儲存訂閱</button>`;
  const f = form.elements;
  for (const key of ['title','provider','url','fee','date']) f[key].value = row?.[key] || '';
  f.state.value = row?.cancelled ? 'cancelled' : 'active';
  function dateLabel() {
    f.date.required = f.state.value === 'cancelled';
    form.querySelector('[data-date-label]').textContent = f.date.required ? '最後可使用日（含當天）' : '下次續訂日（選填）';
  }
  dateLabel();
  f.state.onchange = dateLabel;
  const dialog = createDialog({title:row?'編輯訂閱':'新增訂閱',eyebrow:'訂閱卡片',content:form});
  form.onsubmit = event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const error = form.querySelector('[role=alert]');
    if (!data.title.trim()) { error.textContent = '請輸入服務名稱。'; return; }
    if (data.url && !/^https?:\/\//i.test(data.url)) { error.textContent = '請使用 http 或 https 網址。'; return; }
    if (commit({id:row?.id || crypto.randomUUID(),title:data.title.trim(),provider:data.provider.trim(),fee:data.fee.trim(),url:data.url,date:data.date,cancelled:data.state==='cancelled'})) dialog.close();
    else error.textContent = '無法儲存，請確認同步狀態後再試。';
  };
}

export function renderSubscriptions(root) {
  let rows = JSON.parse(storage.getItem(KEY) || '[]'), filter = groups[0];
  root.innerHTML = `<header class="collection-heading"><h2>我的訂閱</h2><button class="collection-add" data-add>＋ 新增訂閱</button></header>
    <input type="search" aria-label="搜尋訂閱" placeholder="搜尋服務名稱或創作者"><div class="pocket-tags"></div><div class="pocket-list"></div>`;
  const search = root.querySelector('input');
  function draw() {
    const day = today(), q = search.value.trim().toLowerCase();
    root.querySelector('.pocket-tags').innerHTML = groups.map(g=>`<button data-filter="${g}" aria-pressed="${g===filter}">${g} ${rows.filter(r=>g===groups[0]||status(r,day)===g).length}</button>`).join('');
    const visible = rows.filter(r=>(filter===groups[0]||status(r,day)===filter) && (r.title+' '+r.provider).toLowerCase().includes(q));
    root.querySelector('.pocket-list').innerHTML = visible.map(r=>{
      const days = (Date.parse(r.date)-Date.parse(day))/86400000;
      const hint = days===0 ? (r.cancelled?'今天是最後使用日':'今天續訂') : days>0 && days<=7 ? `${days} 天後${r.cancelled?'到期':'續訂'}` : '';
      return `<article data-id="${esc(r.id)}">${collectionMedia('calendar2-check')}<div class="collection-body"><small>${status(r,day)}</small><h3>${esc(r.title)}</h3><p>${[r.provider,r.fee].filter(Boolean).map(esc).join(' · ')}</p>
      ${r.date?`<p>${r.cancelled?'最後可使用日':'續訂日期'} · ${esc(r.date)}</p>`:''}${hint?`<strong>${hint}</strong>`:''}
      <footer>${/^https?:\/\//i.test(r.url)?`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">開啟網站 ↗</a>`:''}<button data-edit>編輯</button><button data-delete>刪除</button></footer></div></article>`;
    }).join('') || '<p>沒有符合的訂閱卡片。</p>';
  }
  function save(next) {
    try { storage.setItem(KEY,JSON.stringify(next)); rows=next; draw(); return true; }
    catch { notify('訂閱變更未儲存，請確認同步狀態。',true); return false; }
  }
  root.onclick = async event => {
    const button=event.target.closest('button'); if (!button) return;
    if (button.dataset.filter) { filter=button.dataset.filter; draw(); return; }
    const row=rows.find(r=>r.id===button.closest('article')?.dataset.id);
    if (button.hasAttribute('data-add') || button.hasAttribute('data-edit')) {
      editor(row,updated=>save(row ? rows.map(r=>r.id===row.id?updated:r) : [updated,...rows]));
    } else if (row && await confirmDialog({title:'刪除「'+row.title+'」的訂閱紀錄？'})) save(rows.filter(r=>r.id!==row.id));
  };
  search.oninput=draw;
  draw();
}
