import examples from './travel-examples.json';
import { collectionMedia } from './collection-card.js';
import { escapeHTML as esc, notify } from './ui.js';

function exampleFor(topic, word, meaning) {
  if (Object.hasOwn(examples, word)) return examples[word];
  if (topic === '大阪地名與車站名稱') return [`${word}までどうやって行けますか。`,`請問怎麼去${meaning}？`];
  if (topic === '店員常用日文') return [`店員さんに「${word}」と言われました。`,`店員對我說：「${meaning}」`];
  if (topic === '大阪關西腔' || topic === '日常寒暄與禮貌用語') return [`友達が「${word}」と言いました。`,`朋友說：「${meaning}」`];
  if (topic === '天氣與氣溫') return [`天気予報で「${word}」という言葉を聞きました。`,`我在氣象預報裡聽到「${meaning}」這個詞。`];
  if (['居酒屋','燒肉與串燒','拉麵與壽司','咖啡廳與甜點','酒類與飲料','日本料理與食材'].includes(topic)) return [`メニューに「${word}」と書いてあります。`,`菜單上寫著「${meaning}」。`];
  if (['電車與地鐵','車站與交通轉乘','機場與登機'].includes(topic)) return [`すみません、「${word}」とはどういう意味ですか。`,`不好意思，請問「${word}」（${meaning}）是什麼意思？`];
  return [`「${word}」は、この場面で使えますか。`,`在這個情境可以用「${word}」（${meaning}）嗎？`];
}

export function phraseSpeaker(text, label) {
  return `<button type="button" data-speak="${esc(text)}" aria-label="${esc(label)}"><i class="bi bi-volume-up" aria-hidden="true"></i> ${esc(label)}</button>`;
}

export function wordCard([topic, word, kana, meaning]) {
  const [sentence, translation] = exampleFor(topic, word, meaning);
  return `<article>${collectionMedia('translate')}<div class="collection-body"><small>${esc(topic)}</small><h3 lang="ja">${esc(word)}</h3>
    <small lang="ja">${esc(kana)}</small><p>${esc(meaning)}</p>
    <div class="collection-example"><small>例句</small><p lang="ja">${esc(sentence)}</p><p>${esc(translation)}</p></div>
    <footer>${phraseSpeaker(kana,'單字發音')}${phraseSpeaker(sentence,'朗讀例句')}</footer></div></article>`;
}

export function speakJapanese(text) {
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) { notify('此瀏覽器不支援語音朗讀。', true); return; }
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ja-JP';
  const voice = synth.getVoices().find(v => /^ja(?:[-_]|$)/i.test(v.lang));
  if (voice) utterance.voice = voice;
  utterance.rate = 0.9;
  utterance.onerror = event => {
    if (!['canceled','interrupted'].includes(event.error)) notify('無法朗讀，請確認裝置已啟用日文語音。', true);
  };
  synth.speak(utterance);
}
