import { confirmDialog, createDialog } from './ui.js';
import { collectionMedia } from './collection-card.js';
import { storage } from './cloud-storage.js';
import { VISIT_KEY, loadVisits, validVisit, splitVisits, taipeiDate, untilNextTaipeiDay } from './medical-data.js';

const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = taipeiDate;
let stopDateRefresh = () => {};

export function renderMedicalSection(root){
  stopDateRefresh();
  let visits;
  try{ visits=loadVisits(storage); }catch{
    root.innerHTML='<section class="medical-panel"><h3>內分泌定期檢查專區</h3><p role="alert">無法讀取看診紀錄，請確認瀏覽器儲存設定後重新開啟。原有資料未被覆寫。</p></section>';
    return;
  }
  let editingId=null;
  root.innerHTML=`<section class="medical-panel" aria-labelledby="medical-title">
    <header class="collection-heading"><h3 id="medical-title">內分泌定期檢查專區</h3><button type="button" class="collection-add" data-add-visit>＋ 新增看診紀錄</button></header>
    <div class="medical-links"><a href="https://netreg.kln.mohw.gov.tw:8142/" target="_blank" rel="noopener noreferrer"><i class="bi bi-activity" aria-hidden="true"></i>看診進度查詢 ↗</a><a href="https://netreg.kln.mohw.gov.tw/QUERY" target="_blank" rel="noopener noreferrer"><i class="bi bi-calendar-check" aria-hidden="true"></i>掛號查詢 ↗</a></div>
    <p class="medical-caption">查詢將另開醫院網站；此處的看診紀錄由你自行填寫。看診日期過後，紀錄會自動移至歷史（以台灣時間為準）。</p>
    <input type="search" id="visit-search" aria-label="搜尋看診紀錄" placeholder="搜尋日期、號碼或備註"><div id="visit-filters" class="pocket-tags"></div><div id="visit-upcoming"></div>
      <form id="visit-form" class="visit-form pocket collection-form">
        <label>看診日期<input name="date" type="date" required></label>
        <label>看診時間（選填）<input name="time" type="time"></label>
        <label>看診號碼（選填）<input name="number" inputmode="numeric" pattern="[0-9]{1,6}" maxlength="6" placeholder="例如：61"></label>
        <label>狀態<select name="status"><option value="scheduled">預約／待看診</option><option value="completed">已完成看診</option></select></label>
        <label class="visit-note">備註（選填）<textarea name="note" maxlength="1000" rows="3" placeholder="醫師、診間或其他想記下的事"></textarea></label>
        <p class="visit-note" role="alert"></p>
        <div class="visit-form-actions"><button type="button" id="visit-cancel">取消</button><button type="submit" class="collection-add">儲存紀錄</button></div>
      </form>
    <p id="visit-message" role="status" aria-live="polite"></p>
    <div id="visit-history"></div>
    <p class="medical-caption">紀錄僅儲存於此瀏覽器，尚未同步雲端。</p>
  </section>`;
  const form=root.querySelector('#visit-form'), message=root.querySelector('#visit-message');
  form.remove();
  const error=form.querySelector('[role=alert]');
  let dialog;
  const card = v => `<article class="visit-card">${collectionMedia('heart-pulse')}<div class="collection-body"><span class="visit-badge">${v.status==='completed'?'已完成':v.date<today()?'歷史預約':'預約／待看診'}</span><h4 class="visit-date">${escape(v.date.replaceAll('-',' / '))}${v.time?` <small>${escape(v.time)}</small>`:''}</h4><p class="visit-number">${v.number?`看診號碼 <strong>${escape(v.number)}</strong> 號`:'尚未填寫看診號碼'}</p>${v.note?`<p class="visit-notes">${escape(v.note)}</p>`:''}<footer class="visit-actions"><button type="button" data-edit="${escape(v.id)}">編輯</button><button type="button" data-remove="${escape(v.id)}">刪除</button></footer></div></article>`;
  let group = '全部';
  const search = root.querySelector('#visit-search');
  search.oninput = () => render();
  root.querySelector('#visit-filters').onclick = event => {
    const chip = event.target.closest('[data-visit-group]');
    if(chip){group=chip.dataset.visitGroup;render();}
  };
  function render(){
    const q = search.value.trim().toLowerCase();
    const {upcoming,history}=splitVisits(visits.filter(v=>[v.date,v.time,v.number,v.note].join(' ').toLowerCase().includes(q)),today());
    root.querySelector('#visit-filters').innerHTML = Object.entries({'全部':upcoming.length+history.length,'待看診':upcoming.length,'歷史':history.length}).map(([name,n])=>`<button class="chip" data-visit-group="${name}" aria-pressed="${group===name}">${name} <small>${n}</small></button>`).join('');
    root.querySelector('#visit-upcoming').hidden = group==='歷史';
    root.querySelector('#visit-history').hidden = group==='待看診';
    root.querySelector('#visit-upcoming').innerHTML=`<h4>本次與下次看診</h4>${upcoming.length?upcoming.map(card).join(''):'<p class="medical-caption">尚未安排下次看診，可在下方新增紀錄。</p>'}`;
    root.querySelector('#visit-history').innerHTML=`<h4>歷史看診 <small>${history.length} 筆</small></h4>${history.length?history.map(card).join(''):'<p class="medical-caption">看診日期過後會自動歸入歷史；也可手動標記為已完成。</p>'}`;
  }
  function persist(next){
    try{storage.setItem(VISIT_KEY,JSON.stringify(next)); visits=next; return true;}
    catch{message.textContent='儲存失敗，請確認瀏覽器儲存空間後重試。';return false;}
  }
  function openEditor(visit) {
    form.reset();
    error.textContent='';
    editingId=visit?.id || null;
    if (visit) for(const key of ['date','time','number','status','note']) form.elements.namedItem(key).value=visit[key];
    dialog=createDialog({title:visit?'編輯看診紀錄':'新增看診紀錄',eyebrow:'',content:form});
  }
  form.querySelector('#visit-cancel').onclick=()=>dialog.close();
  root.onclick=async e=>{
    if(e.target.closest('[data-add-visit]')) { openEditor(); return; }
    const edit=e.target.closest('[data-edit]'), remove=e.target.closest('[data-remove]');
    if(edit){
      const visit=visits.find(v=>v.id===edit.dataset.edit); if(!visit) return;
      openEditor(visit);
    }
    if(remove){
      const visit=visits.find(v=>v.id===remove.dataset.remove);if(!visit || !(await confirmDialog({title:'刪除看診紀錄？',description:`${visit.date} 的紀錄將會移除。`})))return;
      if(persist(visits.filter(v=>v.id!==visit.id))){render();message.textContent='已刪除看診紀錄。';}
    }
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(form);
    const visit={id:editingId||`visit-${crypto.randomUUID()}`,date:data.get('date'),time:data.get('time'),number:data.get('number').trim(),status:data.get('status'),note:data.get('note').trim()};
    if(!validVisit(visit)){error.textContent='請確認日期、時間與看診號碼格式。';return;}
    const next=editingId?visits.map(v=>v.id===editingId?visit:v):[...visits,visit];
    if(persist(next)){dialog.close();render();message.textContent='已儲存看診紀錄。';}
    else error.textContent=message.textContent;
  };
  // Persist the initial visit once, so deleting every record remains an empty list.
  if(storage.getItem(VISIT_KEY)===null) persist(visits);
  render();
  let renderedDate=today(), timer;
  function refreshDate(){
    if(document.visibilityState==='hidden') return;
    const date=today();
    if(date!==renderedDate){renderedDate=date;render();}
    clearTimeout(timer);
    timer=setTimeout(refreshDate,untilNextTaipeiDay());
  }
  document.addEventListener('visibilitychange',refreshDate);
  window.addEventListener('focus',refreshDate);
  timer=setTimeout(refreshDate,untilNextTaipeiDay());
  stopDateRefresh=()=>{
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',refreshDate);
    window.removeEventListener('focus',refreshDate);
  };
}
