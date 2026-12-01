import originalPlaces from './japan-guide.json';
import shops from './osaka-shops.json';
import { escapeHTML as esc } from './ui.js';
const places = [...originalPlaces, ...shops];

export const japanSections = [
  ['japan-food','美食','大阪美食推薦','bi:cup-hot'],
  ['japan-sights','景點','大阪有名景點','bi:camera'],
  ['japan-art','美術館','大阪美術館','bi:palette'],
  ['japan-cafes','咖啡廳','大阪咖啡廳推薦','bi:cup-hot-fill'],
  ['japan-acgn','ACGN','大阪 ACGN 推薦店','bi:controller']
];
const photo = place => import.meta.env.BASE_URL + 'images/japan/' + encodeURIComponent(place.photo);
export function guideCover(category) {
  return photo(places.find(place => place.category === category));
}
export function renderJapanGuide(root, category) {
  const items = places.filter(place => place.category === category);
  const options = values => [...new Set(values)].map(v=>`<option>${esc(v)}</option>`).join('');
  root.innerHTML = `<div class="guide-filters"><label>日本區域<select name="region"><option value="">全部區域</option>${options(items.map(p=>p.region))}</select></label>
    <input type="search" aria-label="搜尋指南" placeholder="搜尋名稱、街區或特色"><div class="pocket-tags guide-areas" aria-label="當地街區"></div></div><p role="status"></p><div class="guide-grid"></div>`;
  const region = root.querySelector('[name=region]'), areas = root.querySelector('.guide-areas'), search = root.querySelector('input');
  let area = '';
  function draw() {
    const visible = items.filter(p=>(!region.value || p.region===region.value) && (!area || p.area===area) && [p.name,p.area,p.note,p.address].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()));
    root.querySelector('[role=status]').textContent = visible.length + ' 筆' + category;
    root.querySelector('.guide-grid').innerHTML = visible.map(p=>{
      const maps = p.mapUrl || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.region,p.name,p.address].filter(Boolean).join(' '));
      const nearby = p.source.includes('/gourmet/gastronomy-');
      return `<article><a class="collection-cover-link" href="${esc(maps)}" target="_blank" rel="noopener" aria-label="${esc(p.name)} Google 地圖"><img loading="lazy" src="${esc(photo(p))}" alt="${p.illustrative?'分類示意圖':esc(p.name)}"></a><div class="collection-body"><small>${esc(p.region)} · ${esc(p.area)}${p.illustrative?' · 分類示意圖':''}</small><h3>${esc(p.name)}</h3><p>${esc(p.note)}</p>${p.address?`<small>${esc(p.address)}</small>`:''}
      <footer><a href="${esc(maps)}" target="_blank" rel="noopener">${nearby?'Google 地圖搜尋店家':'Google 地圖'} ↗</a><a href="${esc(p.source)}" target="_blank" rel="noopener">來源介紹 ↗</a></footer></div></article>`;
    }).join('') || '<p class="collection-empty">沒有符合的地點。</p>';
  }
  function updateAreas() {
    const scoped = items.filter(p=>!region.value || p.region===region.value);
    areas.innerHTML = ['', ...new Set(scoped.map(p=>p.area))].map(a=>`<button data-area="${esc(a)}" aria-pressed="${a===area}">${esc(a || '全部街區')} <small>${a ? scoped.filter(p=>p.area===a).length : scoped.length}</small></button>`).join('');
    draw();
  }
  region.value = '大阪';
  region.onchange = () => {area='';updateAreas();};
  areas.onclick = event => { const b=event.target.closest('[data-area]'); if(b){area=b.dataset.area;updateAreas();} };
  search.oninput = draw;
  updateAreas();
}
