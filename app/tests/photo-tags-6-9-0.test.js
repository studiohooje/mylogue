// 6.9.0 사진 이름표: AI 답의 음식 위치(spot)·헷갈릴 만한 이름(alts)을 읽고, 분석 중엔 스캔, 답이 오면 번호 이름표와 '이 음식은' 창
import test from 'node:test';
import assert from 'node:assert/strict';
import {replyToMsg, newChat, chatHTML, photoPins, altSwap} from '../ai-chat.js';
import {parsePaste} from '../ai-paste.js';
import {cleanMeal} from '../domain.js';

const F = '`'.repeat(3);
const rec = items => `${F}json\n${JSON.stringify({mylogue: 1, records: [{type: 'meal', date: '2026-12-24', time: '12:30', items}]})}\n${F}`;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const items = [
 {name: '연어구이', qty: 1, unit: '인분', kcal: 120, carbs: 0.2, protein: 14.4, fat: 6.3, spot: [30, 62], alts: [{name: '송어구이', kcal: 190, carbs: 0, protein: 24, fat: 10}, '고등어구이', {name: '연어구이', kcal: 1}, '삼치구이']},
 {name: '현미밥', qty: 1, unit: '공기', kcal: 254, carbs: 54.4, protein: 4.8, fat: 0.8, spot: [70, 64], photo: 2},
 {name: '콜라', qty: 1, unit: '캔', kcal: 140, spot: [140, 20]},
];

test('AI 답의 위치·후보를 읽고, 범위를 벗어난 위치·같은 이름 후보는 버린다', () => {
 const [d] = parsePaste(rec(items));
 const [a, b, c] = d.parsedData.items;
 assert.deepEqual(a.spot, [30, 62, 1]);
 assert.deepEqual(a.alts, [{name: '송어구이', calories: 190, carbs: 0, protein: 24, fat: 10}, {name: '고등어구이'}], '값 있는 후보는 값까지, 이름만 온 후보는 이름만');
 assert.deepEqual(b.spot, [70, 64, 2]);
 assert.equal(c.spot, undefined);
 assert.equal('spot' in cleanMeal(a), false, '저장 기록에는 안 들어감');
});

test('분석 중엔 보낸 사진에 스캔, 답이 오면 번호 이름표·카드 번호·빠진 음식', () => {
 const st = newChat(), pic = 'data:image/jpeg;base64,AAAA';
 st.msgs.push({role: 'user', text: '점심', photos: [pic, pic]});
 st.asking = true;
 const scan = chatHTML(st, esc, {connected: true});
 assert.match(scan, /chat-ptag scan-frame/);
 assert.match(scan, /scan-beam/);
 st.asking = false;
 st.msgs.push(replyToMsg(`밥은 한 공기로 봤어요.\n${rec(items)}`));
 const pins = photoPins(st.msgs, 0);
 assert.deepEqual(pins.map(p => [p.key, p.n]), [['1|0|0', 1], ['1|0|1', 2]]);
 const html = chatHTML(st, esc, {connected: true});
 assert.doesNotMatch(html, /scan-beam/);
 assert.match(html, /data-chat-pin="1\|0\|0"[^>]*>.*?<b>1<\/b><span>연어구이/);
 assert.match(html, /class="chat-pinno"[^>]*>1<\/i>연어구이/);
 assert.equal((html.match(/data-chat-missing/g) || []).length, 1, '빠진 음식은 한 번만');
 assert.doesNotMatch(html, /chat-pinpop/);
 st.pin = '1|0|0';
 const pop = chatHTML(st, esc, {connected: true});
 assert.match(pop, /chat-pinpop/);
 assert.match(pop, /data-chat-alt="1\|0\|0\|0"[^>]*>송어구이/);
 assert.match(pop, /data-chat-swap="1\|0\|0"/);
 assert.match(pop, /data-chat-drop="1\|0\|0"/);
 st.msgs[1].cards[0].status = 'saved';
 const saved = chatHTML(st, esc, {connected: true});
 assert.doesNotMatch(saved, /data-chat-pin=|data-chat-missing|chat-pinpop/, '저장한 뒤엔 이름표만 보이고 고치기는 없음');
 assert.match(saved, /class="chat-pin"/);
});

test('위치가 없는 답이면 예전처럼 작은 사진', () => {
 const st = newChat();
 st.msgs.push({role: 'user', text: '', photos: ['x.jpg']}, replyToMsg(rec([{name: '김밥', qty: 1, unit: '줄', kcal: 400}])));
 const html = chatHTML(st, esc, {connected: true});
 assert.match(html, /<div class="chat-photos"><img src="x.jpg"/);
 assert.doesNotMatch(html, /chat-ptag/);
});

test('6.9.1 후보를 고르면 DB에 없어도 AI 추정값으로 바뀌고, 원래 음식은 후보로 남는다', () => {
 const [d] = parsePaste(rec(items));
 const a = d.parsedData.items[0];
 const sw = altSwap(a, a.alts[0]);
 assert.equal(sw.name, '송어구이');
 assert.deepEqual([sw.calories, sw.protein, sw.fat], [190, 24, 10]);
 assert.deepEqual(sw.spot, [30, 62, 1], '이름표 자리는 그대로');
 assert.equal(sw.alts[0].name, '연어구이');
 assert.equal(altSwap(sw, sw.alts[0]).calories, 120, '다시 누르면 되돌아감');
 assert.equal(altSwap(a, a.alts[1]), null, '값 없는 후보는 음식 찾기로');
});

test('6.9.1 말로 고친 답에도 이름표 자리를 옮기고, 사진의 이름표는 가장 새 답을 가리킨다', async () => {
 const {carryChatSpots} = await import('../ai-chat.js');
 const st = newChat(), pic = 'data:image/jpeg;base64,AAAA';
 st.msgs.push({role: 'user', text: '점심', photos: [pic]}, replyToMsg(rec(items.slice(0, 2))));
 st.msgs.push({role: 'user', text: '연어구이 말고 송어구이야'});
 const fixed = replyToMsg(rec([{name: '송어구이', qty: 1, unit: '인분', kcal: 190}, {name: '현미밥', qty: 1, unit: '공기', kcal: 254}]));
 carryChatSpots(st.msgs, fixed.cards);
 const [a, b] = fixed.cards[0].parsedData.items;
 assert.deepEqual(a.spot, [30, 62, 1], '개수가 같으면 같은 순서 자리');
 assert.deepEqual(b.spot, [70, 64, 2], '같은 이름 자리');
 st.msgs.push(fixed);
 assert.deepEqual(photoPins(st.msgs, 0).map(p => p.key), ['3|0|0', '3|0|1']);
 st.msgs.push({role: 'user', text: '저녁', photos: [pic]});
 const other = replyToMsg(rec([{name: '라면', qty: 1, unit: '개', kcal: 500}]));
 carryChatSpots(st.msgs, other.cards);
 assert.equal(other.cards[0].parsedData.items[0].spot, undefined, '새 사진 뒤의 답에는 옮기지 않음');
});

test('6.9.1 직접 찾기에 DB에 없는 이름을 적으면 AI 추정 버튼', () => {
 const st = newChat(), pic = 'data:image/jpeg;base64,AAAA';
 st.msgs.push({role: 'user', text: '', photos: [pic]}, replyToMsg(rec(items.slice(0, 1))));
 st.search = {key: '1|0|0', q: '송어 데리야끼', results: []};
 assert.match(chatHTML(st, esc, {connected: true}), /data-chat-guess[^>]*><span>'송어 데리야끼'<\/span><small>AI 추정으로/);
});
