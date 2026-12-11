// 5.18.21 대표님(목업 확정): 앱이 먼저 묻고 AI는 1번 · 나눔 몫 · 선택지 · 술·음료 중복 막기 · 식사 1건 = 1회
import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePaste} from '../ai-paste.js';
import {shareLabel, reshare, pickOption, dropPhotoDrinks, replyToMsg} from '../ai-chat.js';

const AI = '```json\n' + JSON.stringify({mylogue: 1, records: [{type: 'meal', date: '2026-12-11', time: '21:12', items: [
  {name: '감자탕', qty: 0.25, unit: '그릇', kcal: 520, carbs: 22, protein: 38, fat: 30, share: 4, options: [{label: '소', kcal: 300, carbs: 12, protein: 22, fat: 17}, {label: '중', kcal: 410}, {label: '대', kcal: 520, carbs: 22, protein: 38, fat: 30}], pick: '대'},
  {name: '공깃밥', qty: 1, unit: '공기', kcal: 300, carbs: 66, protein: 5, fat: 1},
  {name: '소주', qty: 5, unit: '잔', kcal: 270, mine: true},
  {name: '콜라', qty: 0.25, unit: '병', kcal: 50, share: 4}]}]}) + '\n```';

test('AI 답의 나눔(share)·선택지(options)·내가 고른 술(mine)이 카드까지 온다', () => {
  const [d] = parsePaste(AI);
  const [tang, rice, soju] = d.parsedData.items;
  assert.equal(tang.share, 4); assert.equal(tang.note, '4명이서 나눔'); assert.equal(tang.pick, '대'); assert.equal(tang.options.length, 3);
  assert.equal(rice.share, undefined); assert.equal(soju.mine, true);
});
test('나눔 몫은 분수로 보이고, 인원을 바꾸면 나눔 음식만 다시 계산(선택지 값도 함께)', () => {
  const [d] = parsePaste(AI); const [tang, rice] = d.parsedData.items;
  assert.equal(shareLabel(tang), '1/4그릇'); assert.equal(shareLabel(rice), null);
  const t3 = reshare(tang, 3);
  assert.equal(t3.share, 3); assert.equal(t3.calories, 693); assert.equal(shareLabel(t3), '1/3그릇'); assert.equal(t3.options[0].calories, 400);
  assert.equal(reshare(rice, 3), rice);
});
test('선택지를 고르면 그 값으로 바뀐다(AI 다시 안 부름)', () => {
  const [d] = parsePaste(AI); const s = pickOption(d.parsedData.items[0], '소');
  assert.equal(s.calories, 300); assert.equal(s.pick, '소'); assert.equal(s.protein, 22);
});
test('메이트 가져오기: 사진에서 본 술·음료는 빼고 내가 고른 것만 남긴다', () => {
  const m = replyToMsg(AI); const names = dropPhotoDrinks(m.cards)[0].parsedData.items.map(it => it.name);
  assert.deepEqual(names, ['감자탕', '공깃밥', '소주']);
});
test('가져오기 창이 AI에게 보내는 말: 인원·사진에 없는 것·내가 마신 것·남긴 양을 한 번에', async () => {
  const {foodPrompt} = await import('../mate-ui.js');
  const at = new Date('2026-12-11T21:12:00').getTime();
  const t = foodPrompt({n: 4, at, picks: ['a', 'b'], extra: '볶음밥 2인분 추가', drink: '소주', cups: 5, left: '반쯤 남김'});
  for (const re of [/\[메이트 가져오기\]/, /21:12/, /사진 2장은 같은 자리/, /4명이서/, /share:4/, /볶음밥 2인분 추가/, /소주 5잔\(나누지 않음\)/, /절반쯤 남겼/]) assert.match(t, re);
  assert.match(foodPrompt({n: 1, at, picks: ['a'], drink: ''}), /술·음료는 적지 말아/);
  assert.match(foodPrompt({n: 3, at, picks: ['a'], memo: '나는 피자 3조각 먹음'}), /참고\(이 말이 사람 수 나누기보다 우선\): 나는 피자 3조각 먹음/);
  assert.match(foodPrompt({n: 1, at, picks: ['a'], drink: '안 마심'}), /안 마셨어요/);
});
test('식사 1건 = 1회: 사진을 보내면 새 식사, 고쳐 말하기는 같은 식사, 질문 글은 식사에 넣지 않는다', async () => {
  const {sessionFor} = await import('../app-chat.js');
  const s = {};
  const a = sessionFor(s, '감자탕', true); assert.match(a, /^[a-z0-9]{6,40}$/);
  assert.equal(sessionFor(s, '뼈찜은 중이었어', false), a);
  assert.equal(sessionFor(s, '저녁 뭐 먹지?', false), '');
  assert.notEqual(sessionFor(s, '꼬치', true), a);
});

test('고른 술은 AI가 내가 고름 표시를 빠뜨려도 남는다(사진 속 다른 음료는 빠짐)', () => {
  const raw = '```json\n' + JSON.stringify({mylogue: 1, records: [{type: 'meal', date: '2026-12-11', items: [{name: '감자탕', qty: 0.25, unit: '그릇', kcal: 520}, {name: '소주', qty: 5, unit: '잔', kcal: 270}, {name: '콜라', qty: 1, unit: '잔', kcal: 90}]}]}) + '\n```';
  const names = c => c[0].parsedData.items.map(it => it.name);
  assert.deepEqual(names(dropPhotoDrinks(replyToMsg(raw).cards, '소주')), ['감자탕', '소주']);
  assert.deepEqual(names(dropPhotoDrinks(replyToMsg(raw).cards, '음료')), ['감자탕', '콜라']);
  assert.deepEqual(names(dropPhotoDrinks(replyToMsg(raw).cards, true)), ['감자탕']);
});
