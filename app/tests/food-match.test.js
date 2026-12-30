import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setFoodRows} from '../food-db.js';
import {matchFood, splitBrand} from '../food-match.js';
import {toDB, undoDB, scaleItem, reshare, saidKcal} from '../ai-chat.js';
const rows = JSON.parse(fs.readFileSync(new URL('../food-db.json', import.meta.url))).rows; setFoodRows(rows);
const it = (name, servingQty, servingUnit, calories, more = {}) => ({name, servingQty, servingUnit, calories, carbs: 1, protein: 1, fat: 1, ...more});

test('가게+메뉴가 확실하면 DB 값, 되돌리면 AI 값', () => {
  const w = toDB(it('버거킹 와퍼', 1, '개', 650)); assert.equal(w.name, '버거킹 와퍼'); assert.equal(w.calories, 706); assert.ok(w.dbWas);
  assert.equal(undoDB(w).calories, 650);
  assert.equal(undoDB(scaleItem(w, 2)).calories, 1300);
  assert.equal(toDB(it('와퍼 · 버거킹', 0.5, '개', 330)).calories, 353);
});
test('피자 조각은 판으로, 치킨은 무게로', () => {
  const p = toDB(it('도미노 라구 스테이크 피자 M', 3, '조각', 750)); assert.equal(p.servingUnit, '판'); assert.equal(p.servingQty, 0.5); assert.equal(p.calories, Math.round(1515 / 2));
  const c = toDB(it('교촌 허니콤보', 0.5, '마리', 1200, {unitGrams: 700})); assert.equal(c.servingUnit, 'g'); assert.equal(c.servingQty, 350); assert.equal(c.calories, 1120);
});
test('나눈 몫은 한 번만: 사람 수를 바꿔도 되돌려도 맞다', () => {
  const s = toDB(it('버거킹 와퍼', 0.5, '개', 325, {share: 2})); assert.equal(s.calories, 353);
  const four = reshare(s, 4); assert.equal(four.servingQty, 0.25);
  const back = undoDB(four); assert.equal(back.servingQty, 0.25); assert.equal(back.share, 4); assert.ok(Math.abs(back.calories - 163) <= 1);
});
test('확실하지 않으면 값을 바꾸지 않는다', () => {
  for (const n of ['김치찌개', '아이스 아메리카노', '페퍼로니 피자', '엽기떡볶이', '달콤 티라미수', '버거킹 세상에없는버거', '와퍼']) assert.equal(toDB(it(n, 1, '인분', 500)).dbWas, undefined, n);
  const far = toDB(it('버거킹 와퍼', 1, '개', 1500)); assert.equal(far.calories, 1500); assert.equal(far.alts[0].calories, 706); // 크게 다르면 후보로만
  const b = toDB(it('교촌 허니콤보', 1, '마리', 1900)); assert.equal(b.servingQty, 695); assert.equal(b.from, '브랜드 값'); // 6.18.0 무게를 안 적어도 그 가게 한 마리 무게로
  assert.equal(matchFood(it('버거킹 와퍼', 1, '개', 650, {fromMine: true})), null);
  assert.equal(matchFood(it('버거킹 와퍼', 1, '개', 650, {options: [{}]})), null);
  assert.ok(saidKcal('와퍼 700kcal 먹었어')); assert.ok(!saidKcal('와퍼 먹었어'));
});
test('추정 줄(x)은 자동으로 쓰지 않는다', () => { for (const r of rows.filter(r => r[8] === 'x' && r[1] && r[4] > 0)) { const m = matchFood(it(`${r[1]} ${r[0]}`, 1, r[2], r[4], {unitGrams: r[3] || 100})); if (m?.food) assert.notEqual(m.food.dbTag, 'x'); } });
test('외식 줄을 제 이름으로 넣으면 다른 메뉴로 가지 않는다', () => {
  const list = rows.filter(r => r[8] === 'f' && !r[10] && r[4] > 30 && !['g', 'ml'].includes(r[2])).filter((_, i) => i % 9 === 0); let hit = 0, bad = [];
  for (const r of list) { const m = matchFood(it(`${r[1]} ${r[0]}`, 1, r[2], r[4], {unitGrams: r[3]})); if (m?.food) { hit++; const k = m.food.calories * m.qty * (['g', 'ml'].includes(m.food.servingUnit) ? .01 : 1); if (Math.abs(k - r[4]) / r[4] > .1) bad.push([r[1], r[0], r[4], m.food.name, k]); } }
  console.log('맞춤', hit, '/', list.length, '값 10% 넘게 다름', bad.length, JSON.stringify(bad.slice(0, 8)));
  assert.ok(hit / list.length > .9); assert.ok(bad.length / hit < .02);
});
test('가게 이름 읽기', () => { assert.equal(splitBrand('써브웨이 이탈리안 비엠티').brand, '서브웨이'); assert.equal(splitBrand('메가 MGC 커피 딸기라떼')?.brand, '메가MGC커피'); assert.equal(splitBrand('제육볶음'), null); });
