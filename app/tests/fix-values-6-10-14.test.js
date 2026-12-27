import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fixValues, clash} from '../tools/fix-values.mjs';
const rows = JSON.parse(fs.readFileSync(new URL('../food-db.json', import.meta.url))).rows, find = (b, n) => rows.find(r => r[8] === 'f' && r[1] === b && r[0] === n);

test('6.10.14 카페 음료는 100ml가 아니라 한 잔 값', () => {
  assert.deepEqual(find('빽다방', '카페라떼(ICED)').slice(2, 5), ['잔', 660, 167]);
  for(const b of ['빽다방', '컴포즈커피', '메가MGC커피']) assert.ok(rows.filter(r => r[8] === 'f' && r[1] === b && r[2] === 'ml').length <= 2, b);
});
test('6.10.14 추정한 탄수·지방은 공개된 당류·포화지방보다 작지 않다', () => {
  const est = rows.filter(r => r[8] === 'f' && r[12] === 'cf' && r[10] !== 1), odd = est.filter(r => r[11]?.[2] > r[7] + .5 || r[11]?.[0] > r[5] + 1);
  assert.ok(est.length > 15000); assert.ok(odd.length < 100, String(odd.length));
});
test('6.10.14 공개값끼리 안 맞으면 확인 필요, 원래 싱거운 음료는 풀기', () => {
  assert.equal(clash(['a', 'b', '잔', 480, 418, 0, 142, 0, 'f', '', 0, [9, null, 10, 43], 'cf']), true);
  const r = [['아메리카노', '가', '잔', 355, 7, 0, 1.1, 0, 'f', '', 1, [0, null, 0, 4]], ['이상 피자 R', '나피자', '판', 500, 350, 30, 20, 10, 'f', '', 0, null], ['라떼', '다', 'ml', 0, 25, 1, 1, 1, 'f', '', 0, null]];
  fixValues(r, [{brand: '다', displayName: '라떼', label: {kcal: 167, servingMl: 660, servingLabel: '660ml', sugar: 6, protein: 8, satFat: 6.4, sodium: 87, carbs: null, fat: null}}]);
  assert.deepEqual([r[0][10], r[1][10]], [0, 1]); assert.deepEqual(r[2].slice(2, 8), ['잔', 660, 167, 6.6, 8, 6.6], '라벨에 없는 탄·지는 다른 공개 자료 값을 살린다');
});
