import { prepareImage, safeImage } from './appearance.js';
export const validCover = value => {
  if (safeImage(value)) return value;
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; }
  catch { return ''; }
};
export const coverPosition = value => Number.isFinite(Number(value)) ? Math.max(0, Math.min(100, Number(value))) : 50;

export const coverFit = value => value === 'contain' ? 'contain' : 'cover';
export function dragCover(image, box, start, dx, dy, fit = 'cover') {
  const width = box.clientWidth, height = box.clientHeight;
  if (!image.naturalWidth || !image.naturalHeight) return {x:start.x,y:start.y};
  const scale = (fit==='contain'?Math.min:Math.max)(width/image.naturalWidth,height/image.naturalHeight);
  const freeX=width-image.naturalWidth*scale, freeY=height-image.naturalHeight*scale;
  return {x:Math.abs(freeX)>1?coverPosition(start.x+dx/freeX*100):start.x,y:Math.abs(freeY)>1?coverPosition(start.y+dy/freeY*100):start.y};
}

export function mountSectionCover(section, commit) {
  let host = document.querySelector('.detail-cover');
  if (!host) {
    host = document.createElement('header'); host.className = 'detail-cover';
    const icon = document.getElementById('d-ic'); icon.before(host);
    for (const id of ['d-ic','d-title','d-group']) host.append(document.getElementById(id));
  }
  host.querySelectorAll('.detail-cover-image,.detail-cover-tools,.detail-cover-status').forEach(el => el.remove());
  const image = document.createElement('img'); image.className = 'detail-cover-image'; image.alt = ''; image.draggable = false; host.prepend(image);
  const tools = document.createElement('div'); tools.className = 'detail-cover-tools';
  tools.innerHTML = `<button type="button" data-edit>編輯封面</button><div class="detail-cover-editor" hidden><label class="cover-upload">上傳圖片<input type="file" accept="image/jpeg,image/png,image/webp" hidden></label><input type="url" aria-label="圖片網址" placeholder="貼上圖片網址"><select data-fit aria-label="封面顯示方式"><option value="cover">填滿裁切</option><option value="contain">完整顯示</option></select><button type="button" data-remove>移除</button><button type="button" data-cancel>取消</button><button type="button" data-save>儲存</button><span>拖曳圖片調整位置，或按 Ctrl / ⌘ + V 貼上圖片</span></div>`;
  host.append(tools);
  const message = document.createElement('p'); message.className = 'detail-cover-status'; message.setAttribute('role','status'); host.append(message);
  const editor = tools.querySelector('.detail-cover-editor'), edit = tools.querySelector('[data-edit]'), url = tools.querySelector('[type=url]');
  let cover, x, y, fit, editing = false, busy = false, drag;
  const update = () => {
    image.hidden = !cover;
    if (cover) image.src = cover; else image.removeAttribute('src');
    image.style.objectFit = fit;
    tools.querySelector('[data-fit]').value=fit;
    image.style.objectPosition = `${x}% ${y}%`;
    host.classList.toggle('has-cover', !!cover); host.classList.toggle('cover-editing', editing);
    editor.hidden = !editing; edit.hidden = editing; edit.textContent = cover ? '編輯封面' : '新增封面';
    tools.querySelectorAll('button,input,select').forEach(el => el.disabled = busy);
  };
  const reset = () => { fit=coverFit(section.coverFit); cover = validCover(section.cover); x = coverPosition(section.coverX); y = coverPosition(section.coverY); url.value = cover.startsWith('http') ? cover : ''; editing = false; message.textContent = ''; update(); };
  const start = () => { editing = true; update(); };
  edit.onclick = () => { start(); host.focus(); };
  host.tabIndex = 0; host.setAttribute('aria-label','分區封面，可貼上圖片');
  const applyFile = async file => {
    if (!file || busy) return;
    start(); busy = true; update(); message.textContent = '處理圖片中…';
    try { cover = await prepareImage(file, 'background'); x = y = 50; url.value = ''; message.textContent = '圖片已更新，請儲存。'; }
    catch (error) { message.textContent = error.message; }
    finally { busy = false; update(); }
  };
  tools.querySelector('[type=file]').onchange = event => applyFile(event.target.files[0]);
  tools.querySelector('[data-fit]').onchange=event=>{fit=event.target.value;update();};
  url.oninput = () => { cover = validCover(url.value.trim()); update(); };
  host.onpaste = event => {
    if (event.target.matches('input[type=url]')) return;
    const file = [...(event.clipboardData?.items || [])].find(item => item.type.startsWith('image/'))?.getAsFile();
    if (file) { event.preventDefault(); void applyFile(file); return; }
    const value = validCover(event.clipboardData?.getData('text')?.trim());
    if (value && !busy) { event.preventDefault(); start(); cover = value; url.value = value; x = y = 50; update(); }
  };
  tools.querySelector('[data-remove]').onclick = () => { cover = ''; url.value = ''; update(); };
  tools.querySelector('[data-cancel]').onclick = reset;
  tools.querySelector('[data-save]').onclick = () => {
    if (url.value.trim() && !validCover(url.value.trim())) { message.textContent = '請輸入有效的圖片網址。'; return; }
    try { commit({cover,coverX:x,coverY:y,coverFit:fit}); editing = false; message.textContent = '封面已儲存。'; update(); }
    catch { message.textContent = '儲存失敗，請確認瀏覽器儲存空間後再試。'; }
  };
  host.onpointerdown = event => {
    if (!editing || busy || !cover || event.target.closest('.detail-cover-tools') || event.button !== 0) return;
    event.preventDefault(); drag = {id:event.pointerId,sx:event.clientX,sy:event.clientY,x,y}; host.setPointerCapture(event.pointerId);
  };
  host.onpointermove = event => {
    if (!drag || drag.id !== event.pointerId) return;
    ({x,y}=dragCover(image,host,drag,event.clientX-drag.sx,event.clientY-drag.sy,fit)); update();
  };
  host.onpointerup = host.onpointercancel = () => { drag = null; };
  host.onkeydown = event => {
    if (!editing || event.target !== host) return;
    const directions = {ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]};
    const delta = directions[event.key];
    if (delta) { event.preventDefault(); x = coverPosition(x+delta[0]); y = coverPosition(y+delta[1]); update(); }
    if (event.key === 'Escape') { event.stopPropagation(); reset(); }
  };
  image.onerror = () => { message.textContent = '圖片無法載入，請上傳圖片或更換網址。'; };
  reset();
}
