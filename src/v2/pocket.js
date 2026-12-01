import { wordCard, phraseSpeaker, speakJapanese } from './word-card.js';
import library from './travel-library.json';
import routes from './osaka-rail.json';
import { decks } from './osaka.js';
import { storage } from './cloud-storage.js';
import { escapeHTML as esc, confirmDialog, createDialog } from './ui.js';
import { collectionMedia, useImageFallback } from './collection-card.js';
import { validCover } from './section-cover.js';
import './pocket.css';

const normalize = value => value.normalize('NFKC').toLowerCase()
  .replace(/[ァ-ヶ]/g, c=>String.fromCharCode(c.charCodeAt(0)-96));

function bindSpeech(root) {
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-speak]');
    if (button) speakJapanese(button.dataset.speak);
  });
}

function renderVocabulary(root) {
  root.innerHTML = '<h2>大阪旅行單字庫</h2><input type="search" aria-label="搜尋日文、讀音、中文或主題" placeholder="搜尋日文、讀音、中文或主題"><div class="deck-index"></div><div class="word-results"></div>';
  const search = root.querySelector('input'), index = root.querySelector('.deck-index'), results = root.querySelector('.word-results');
  let selected = '', limit = 60;
  index.innerHTML = Object.entries(library).map(([topic, rows]) =>
    `<button type="button" class="deck-tile" data-topic="${esc(topic)}">${collectionMedia('translate')}<span><strong>${esc(topic)}</strong><small>${rows.length} 詞</small></span></button>`).join('');
  function draw() {
    const q = normalize(search.value.trim());
    index.hidden = !!selected || !!q;
    if (!index.hidden) { results.innerHTML = ''; return; }
    const hits = Object.entries(library).filter(([topic])=>!selected || topic===selected).flatMap(([topic, rows])=>
      rows.filter(row=>normalize([topic,...row].join(' ')).includes(q)).map(row=>[topic,...row]));
    results.innerHTML = `<button data-back>← 全部牌組</button><h3>${esc(selected || '搜尋結果')} · ${hits.length} 詞</h3>
      <div class="pocket-list">${hits.slice(0,limit).map(wordCard).join('') || '<p class="collection-empty">沒有符合的單字。</p>'}</div>
      ${hits.length>limit?'<button data-more>顯示更多</button>':''}`;
  }
  root.onclick = event => {
    const button = event.target.closest('[data-topic],[data-back],[data-more]');
    if (!button) return;
    if (button.hasAttribute('data-more')) limit += 60;
    else { selected = button.dataset.topic || ''; search.value = ''; limit = 60; }
    draw();
    if (!button.hasAttribute('data-more')) {
      search.focus({preventScroll:true});
      search.scrollIntoView({block:'start'});
    }
  };
  search.oninput = () => { limit = 60; draw(); };
  bindSpeech(root);
}

function renderRail(root) {
  root.innerHTML = `<h2>大阪車站發音</h2><label>選擇路線<select class="rail-route">${Object.keys(routes).map(name=>`<option>${esc(name)}</option>`).join('')}</select></label>
    <input type="search" aria-label="跨路線搜尋車站" placeholder="跨路線搜尋站名或假名，例如：関西空港">
    <p class="rail-caption"></p><div class="pocket-list"></div>
    <p><a href="https://www.kansai-airport.or.jp/access/from-airport/train" target="_blank" rel="noopener">關西機場交通指南 ↗</a> · <a href="https://www.jr-odekake.net/station/pdf/ubn.pdf" target="_blank" rel="noopener">JR 近畿路線圖 ↗</a></p>`;
  const route = root.querySelector('select'), search = root.querySelector('input');
  function draw() {
    const q = normalize(search.value.trim()).replaceAll('關','関').replaceAll('機場','空港');
    const matches = Object.entries(routes).flatMap(([line, stations]) =>
      (q || line === route.value ? stations : []).filter(([name,kana])=>!q || normalize(name+' '+kana).includes(q))
        .map(([name,kana])=>`<article>${collectionMedia('train-front')}<div class="collection-body"><small>${esc(line)}</small><h3 lang="ja">${esc(name)}</h3><small lang="ja">${esc(kana)}</small><footer>${phraseSpeaker(kana,'站名發音')}</footer></div></article>`));
    root.querySelector('.rail-caption').textContent = q ? `找到 ${matches.length} 筆路線站名` : '依站序排列。JR 收錄大阪府內車站，各車種停靠站請以當班列車顯示為準。';
    root.querySelector('.pocket-list').innerHTML = matches.join('');
  }
  route.onchange = () => { search.value = ''; draw(); };
  search.oninput = draw;
  bindSpeech(root);
  draw();
}

function renderConversations(root) {
  root.innerHTML = '<h2>情境會話</h2><div class="pocket-tags" role="group" aria-label="會話主題"></div><div class="pocket-list"></div>';
  const filters = root.querySelector('.pocket-tags'), list = root.querySelector('.pocket-list');
  filters.innerHTML = ['全部', ...decks.map(([topic])=>topic)].map((topic,i)=>
    `<button type="button" data-topic="${i}">${esc(topic)}</button>`).join('');
  function draw(topicIndex) {
    filters.querySelectorAll('button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===topicIndex)));
    list.innerHTML = (topicIndex ? [decks[topicIndex-1]] : decks).flatMap(([topic, phrases])=>
      phrases.map(([jp, reading, meaning])=>`<article>${collectionMedia('chat-square-text')}<div class="collection-body"><small>${esc(topic)}</small><h3 lang="ja">${esc(jp)}</h3><small lang="ja">${esc(reading)}</small><p>${esc(meaning)}</p><footer>${phraseSpeaker(reading,'朗讀會話')}</footer></div></article>`)
    ).join('');
  }
  filters.onclick = event => {
    const button = event.target.closest('[data-topic]');
    if (button) draw(Number(button.dataset.topic));
  };
  bindSpeech(root);
  draw(0);
}

export function renderJapanese(root) {
  const views = [['參考牌組',renderVocabulary],['大阪車站發音',renderRail],['情境會話',renderConversations],['生活筆記',panel=>renderCollection(panel,false)]];
  root.innerHTML = `<nav class="pocket-tags" aria-label="日語生活">${views.map(([label],i)=>`<button data-view="${i}" aria-pressed="${i===0}">${label}</button>`).join('')}</nav>
    ${views.map((_,i)=>`<section data-panel="${i}" ${i?'hidden':''}></section>`).join('')}`;
  const panels = [...root.querySelectorAll('[data-panel]')];
  root.querySelector('nav').onclick = event => {
    const button = event.target.closest('[data-view]');
    if (!button) return;
    const view = Number(button.dataset.view);
    root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    panels.forEach((panel,i)=>{ panel.hidden = i!==view; });
    if (!panels[view].hasChildNodes()) views[view][1](panels[view]);
  };
  renderVocabulary(panels[0]);
}

export function renderCollection(root, sites = true, sectionId = '') {
  const key = sectionId ? 'yozulife:section-cards:v1' : sites ? 'yozulife:sites:v1' : 'yozulife:japanese-notes:v1';
  const readLists = () => JSON.parse(storage.getItem(key) || '{}');
  let rows = sectionId ? readLists()[sectionId] || [] : JSON.parse(storage.getItem(key) || '[]');
  let tag = null;
  const addLabel = sites ? '新增網站' : '新增卡片';
  const searchLabel = sites ? '搜尋網站、網址或標籤' : '搜尋卡片或分類';
  root.innerHTML = `<header class="collection-heading"><h2>${sites ? 'SAVE · 網站收藏' : sectionId ? '分區卡片' : '生活筆記'}</h2><button type="button" class="collection-add" data-add>＋ ${addLabel}</button></header>
    <div class="collection-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" placeholder="${searchLabel}" aria-label="${searchLabel}"></div>
    <div class="pocket-tags" role="group" aria-label="卡片分類"></div><p class="collection-count" role="status"></p><div class="pocket-list"></div>`;
  const search = root.querySelector('input'), filters = root.querySelector('.pocket-tags');
  const count = root.querySelector('[role=status]'), list = root.querySelector('.pocket-list');
  const icon = sites ? 'bookmark' : 'journal-text';
  useImageFallback(root);
  const matchesTag = (row, value) => value === '' ? !row.tags?.length : row.tags?.includes(value);

  function draw() {
    const tags = [...new Set(rows.flatMap(row => row.tags || []))];
    if (tag && !tags.includes(tag)) tag = null;
    const choices = [null, '', ...tags];
    filters.innerHTML = choices.map((value,i) => {
      const total = value === null ? rows.length : rows.filter(row=>matchesTag(row,value)).length;
      const label = value === null ? '全部' : value || '未分類';
      return `<button type="button" data-tag-index="${i}" aria-pressed="${tag===value}">${esc(label)} <small>${total}</small></button>`;
    }).join('');
    filters.querySelectorAll('button').forEach((button,i) => {
      button.onclick = () => { tag = choices[i]; draw(); filters.children[i]?.focus(); };
    });
    const q = normalize(search.value.trim());
    const visible = rows.filter(row => (tag === null || matchesTag(row,tag)) &&
      normalize([row.title,row.url,row.body,...(row.tags || [])].join(' ')).includes(q));
    count.textContent = `${visible.length} 張${sites ? '網站收藏' : '卡片'}`;
    list.innerHTML = visible.map(row => {
      const blank = row.template === 'blank';
      const url = sites && /^https?:\/\//i.test(row.url) ? validCover(row.url) : '';
      const host = url ? new URL(url).hostname : '';
      const media = collectionMedia(icon, validCover(row.cover));
      return `<article data-id="${esc(row.id)}"${blank ? ' class="blank-card"' : ''}>
        ${blank ? '' : host ? `<a class="collection-cover-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="開啟 ${esc(row.title)}">${media}<span>${esc(host)} ↗</span></a>` : media}
        <div class="collection-body"><h3>${esc(row.title)}</h3>${row.body ? `<p>${esc(row.body)}</p>` : ''}
        ${blank ? '' : `<div class="collection-labels">${(row.tags?.length ? row.tags : ['未分類']).map(t=>`<span>${esc(t)}</span>`).join('')}</div>`}
        <footer>${host ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">開啟網站 ↗</a>` : ''}
        <button type="button" data-edit>編輯</button><button type="button" data-delete>刪除</button></footer></div></article>`;
    }).join('') || `<p class="collection-empty">${rows.length ? '沒有符合條件的卡片。' : `目前沒有卡片。點「${addLabel}」建立第一張。`}</p>`;
  }

  function commit(next) {
    storage.setItem(key, JSON.stringify(sectionId ? {...readLists(), [sectionId]:next} : next));
    rows = next;
    draw();
  }

  function openEditor(existing) {
    const form = document.createElement('form');
    form.className = 'pocket collection-form';
    form.innerHTML = `<label>卡片模板<select name="template"><option value="standard">標準卡片（預設）</option><option value="blank">空白模板</option></select></label>
      <p class="template-help" data-template-help hidden>先儲存標題即可。可之後把 AI 整理好的內容貼進來。</p>
      <label>${sites ? '網站名稱' : '卡片標題'}<input name="title" required maxlength="120" value="${esc(existing?.title)}"></label>
      ${sites ? `<label>網站網址<input name="url" type="url" value="${esc(existing?.url)}" placeholder="https://"></label>` : `<label>內容<textarea name="body" rows="4" maxlength="5000">${esc(existing?.body)}</textarea></label>`}
      <label>分類標籤（以逗號分隔）<input name="tags" maxlength="250" value="${esc(existing?.tags?.join('、'))}" placeholder="例如：大阪、美食"></label>
      <label>封面圖片網址（選填）<input name="cover" type="url" value="${esc(existing?.cover)}" placeholder="https://"></label>
      <p role="alert"></p><div class="collection-edit-actions"><button type="button" data-cancel>取消</button><button type="submit" class="collection-add">儲存</button></div>`;
    const dialog = createDialog({title:existing ? (sites ? '編輯網站' : '編輯卡片') : addLabel, eyebrow:'', content:form});
    const templateSelect = form.elements.template;
    templateSelect.value = existing?.template === 'blank' ? 'blank' : 'standard';
    function updateRequirements() {
      const blank = templateSelect.value === 'blank';
      form.elements[sites ? 'url' : 'body'].required = !blank;
      form.querySelector('[data-template-help]').hidden = !blank;
    }
    templateSelect.onchange = updateRequirements;
    updateRequirements();
    form.querySelector('[data-cancel]').onclick = () => dialog.close();
    form.onsubmit = event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const error = form.querySelector('[role=alert]');
      const title = data.title.trim(), body = data.body?.trim();
      const url = data.url?.trim(), cover = data.cover.trim();
      const template = data.template === 'blank' ? 'blank' : 'standard';
      if (!title || (template==='standard' && !(sites ? url : body))) { error.textContent = '請填寫標題與必填內容。'; return; }
      if ((url && !validCover(url)?.startsWith('http')) || (cover && !validCover(cover)?.startsWith('http'))) {
        error.textContent = '網址須使用 http 或 https。'; return;
      }
      const tags = [...new Set(data.tags.split(/[,，、]/).map(t=>t.trim()).filter(Boolean))];
      const row = {id:existing?.id || crypto.randomUUID(), title, tags, cover, template, ...(sites ? {url} : {body})};
      try {
        commit(existing ? rows.map(item=>item.id===row.id ? row : item) : [row,...rows]);
        dialog.close();
        if (!existing) root.querySelector('[data-add]').focus();
      } catch (err) { error.textContent = '儲存失敗：' + err.message; }
    };
  }

  search.oninput = draw;
  root.querySelector('[data-add]').onclick = () => openEditor();
  list.onclick = async event => {
    const button = event.target.closest('button');
    const row = rows.find(item=>item.id===button?.closest('article')?.dataset.id);
    if (!row) return;
    if (button.hasAttribute('data-edit')) openEditor(row);
    else if (button.hasAttribute('data-delete') && await confirmDialog({title:'刪除「' + row.title + '」？'})) {
      try { commit(rows.filter(item=>item.id!==row.id)); }
      catch (error) { count.textContent = '刪除失敗：' + error.message; }
    }
  };
  draw();
}
