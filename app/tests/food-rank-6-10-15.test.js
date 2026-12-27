import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setFoodRows, searchFoodDB, findFoodDB} from '../food-db.js';
import {brandAsked} from '../food-rank.js';
const rows = JSON.parse(fs.readFileSync(new URL('../food-db.json', import.meta.url))).rows; setFoodRows(rows);
const top = (q, n = 5) => searchFoodDB(q, n).slice(0, n).map(f => f.name);

test('6.10.15 가게 이름만 치면 대표 메뉴부터', () => {
  for (const [q, first] of [['버거킹', /와퍼/], ['맘스터치', /싸이버거/], ['교촌', /허니콤보/], ['bhc', /뿌링클/], ['메가커피', /아메리카노/], ['컴포즈', /아메리카노/], ['도미노', /포테이토/], ['7번가', /피자/], ['서브웨이', /샌드위치 15cm/]]) assert.match(top(q)[0], first, q);
  for (const q of ['7번가', '도미노', '미스터피자', '피자헛', '피자알볼로', '교촌']) assert.ok(!top(q, 6).some(n => /소스|피클|토핑|음료|콜라|쥬스/.test(n)), `${q}: ${top(q, 6)}`);
});
test('6.10.15 음식 말은 가게로 보지 않고, 메뉴까지 치면 그 메뉴', () => {
  for (const q of ['샐러드', '포케', '피자', '치킨', '뉴욕', '아바라', '김밥']) assert.equal(brandAsked(q, rows), '', q);
  assert.match(top('맘스터치 콜라')[0], /콜라/); assert.match(top('교촌 웨지감자')[0], /웨지감자/);
});
test('6.10.15 번호로 찾기: 그대로·예전 단위', () => {
  const f = searchFoodDB('메가커피 바닐라라떼', 1)[0]; assert.equal(findFoodDB(f.id).name, f.name);
  assert.equal(findFoodDB(f.id.replace(/\|[^|]*$/, '|ml')).name, f.name); assert.equal(findFoodDB('fooddb:f:없는|것|개'), null);
});
