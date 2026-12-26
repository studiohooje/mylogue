import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../food-db.js';
import {pizzaChips, pizzaSlices, chickenPiece, servingChips} from '../serving-size.js';
import {RAGU} from '../tools/domino-ragu-menu.mjs';

test('6.10.8 피자 조각: L 8·M 6조각, 판 피자는 판의 몇 분의 몇, 치킨 메뉴는 피자가 아님', () => {
  const L = {brand: '도미노피자', name: '도미노피자 라구 스테이크 오리지널 L', servingUnit: '판', size: 'L'};
  assert.equal(pizzaSlices(L), 8);
  assert.deepEqual(pizzaChips(L).map(c => [c.label, c.qty]), [['1조각', 0.125], ['2조각', 0.25], ['3조각', 0.375], ['반 판', 0.5], ['1판', 1]]);
  assert.equal(pizzaSlices({...L, name: '도미노피자 포테이토 오리지널 M', size: 'M'}), 6);
  assert.equal(pizzaSlices({brand: '미스터피자', name: '간장 순살 치킨 한마리 사이드', servingUnit: '회', unitGrams: 532}), 0);
  assert.deepEqual(pizzaChips({brand: '파파존스', name: '파파존스 수퍼파파스 라지(L) 조각', servingUnit: '조각'}).at(-1), {label: '1판', qty: 8});
});
test('6.10.8 치킨 조각 세기(꾸브라꼬 포함): 뼈 100g·순살 30g, 마리 칩도 있음', () => {
  const f = {brand: '꾸브라꼬', name: '꾸브라꼬 소금꾸브', servingUnit: 'g'};
  assert.equal(chickenPiece(f).grams, 100);
  assert.equal(chickenPiece({brand: '교촌치킨', name: '교촌치킨 순살 오리지날', servingUnit: 'g'}).grams, 30);
  assert.ok(servingChips(f).some(c => c.label === '1마리'));
});
test('6.10.8 도미노 라구 스테이크: 69줄, 도우는 메뉴 안에서 고르고 검색엔 메뉴 한 줄', () => {
  assert.equal(RAGU.length, 69);
  F.setFoodRows(JSON.parse(fs.readFileSync(new URL('../food-db.json', import.meta.url))).rows);
  const hits = F.searchFoodDB('라구 스테이크', {limit: 6});
  assert.deepEqual(hits.map(f => f.name), ['도미노피자 라구 스테이크 오리지널 M', '도미노피자 라구 스테이크+포테이토 오리지널 M', '도미노피자 라구 스테이크+블랙타이거 슈림프 오리지널 M']);
  const f = hits[0];
  assert.equal(f.menuName, '도미노피자 라구 스테이크');
  assert.equal(Object.keys(f.doughIds).length, 14);
  assert.equal(Object.keys(f.doughIds)[0], '오리지널');
  assert.equal(F.findFoodDB(f.doughIds['씬']).name, '도미노피자 라구 스테이크 씬 M');
  assert.equal(F.searchFoodDB('라구 스테이크 씬', {limit: 3})[0].name, '도미노피자 라구 스테이크 씬 M');
  assert.equal(F.findFoodByName('도미노피자 라구 스테이크 나폴리 L').calories, 2060);
});
