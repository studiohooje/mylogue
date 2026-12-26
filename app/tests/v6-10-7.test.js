import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pickPraise} from '../praise.js';
import {KKB} from '../tools/kkubeurakko-menu.mjs';

const T = '2026-12-26', empty = {body: [], meals: [], workouts: []};
test('6.10.7 칭찬 스티커: 저장 전후로 칭찬을 고른다(첫 기록 > 다 채움 > 운동·휴식·체중)', () => {
  assert.equal(pickPraise(empty, {...empty, meals: [{date: T}]}, T), 'hi');
  const base = {body: [{date: T}], meals: [{date: T}], workouts: []};
  assert.equal(pickPraise(base, {...base, workouts: [{date: T}]}, T), 'yay');
  const m = {body: [], meals: [{date: '2026-12-20'}], workouts: []};
  assert.equal(pickPraise(m, {...m, workouts: [{date: T}]}, T), 'flex');
  assert.equal(pickPraise(m, {...m, workouts: [{date: T, rest: true}]}, T), 'sleep');
  assert.equal(pickPraise(m, {...m, body: [{date: T}]}, T), 'scale');
  assert.equal(pickPraise(m, {...m, workouts: [{date: T, planned: true}]}, T), null, '계획만 세운 운동은 칭찬하지 않음');
  assert.equal(pickPraise(m, {...m, meals: [...m.meals, {date: T}]}, T), null, '식사 하나로는 없음');
});
test('6.10.7 꾸브라꼬: 치킨 12종(100g당·공식) + 순살 한 마리 12종 + 사이드 16종이 음식 DB에 있다', () => {
  assert.equal(KKB.length, 40);
  const rows = JSON.parse(fs.readFileSync(new URL('../food-db.json', import.meta.url))).rows.filter(r => r[1] === '꾸브라꼬');
  assert.equal(rows.length, 40);
  const salt = rows.find(r => r[0] === '소금꾸브' && r[2] === 'g');
  assert.deepEqual(salt.slice(4, 9), [182.2, 1.2, 24.2, 9, 'f']);
  assert.equal(rows.find(r => r[0] === '소금꾸브 순살 한 마리')[4], 1020);
  assert.ok(rows.every(r => /꾸브라꼬/.test(r[9])), '꾸브라꼬로 검색되게 별칭');
});
