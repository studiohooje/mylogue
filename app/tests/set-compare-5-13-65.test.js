import test from 'node:test';
import assert from 'node:assert/strict';
import {setCompareHTML, lastSessions} from '../quick-entry.js';

const ex = 'exercise:체스트 프레스';
const mk = (d, sets) => ({id: 'w' + d, date: d, exercises: [{exerciseId: ex, sets: sets.map(([w, r]) => ({weight: w, reps: r, unit: 'kg', completed: true}))}]});

test('실시간 비교 표: 지난 최대 5번 + 오늘 줄, 지난번 같은 세트와 차이', () => {
  const db = {workouts: ['2026-12-03','2026-11-29','2026-11-26','2026-11-21','2026-11-18','2026-11-10'].map((d, i) => mk(d, [[60 - i, 15], [60, 15]]))};
  const prev = lastSessions(db, {exerciseId: ex, machineId: '', date: '2026-12-07'}, 5);
  assert.equal(prev.length, 5);
  const html = setCompareHTML(prev, [{id: 'a', weight: 50, reps: 15, unit: 'kg'}, {id: 'b', weight: 60, reps: 12, unit: 'kg'}], {editing: true});
  assert.match(html, /지난 5번/);
  assert.match(html, /data-q-edit-set="a"[^>]*><span class="sc-v">50kg×15<small class="dn">−10kg/);
  assert.match(html, /data-q-edit-set="b"[^>]*><span class="sc-v">60kg×12<small class="dn">−3회/);
  assert.match(html, /3세트<br>지금/);
  assert.doesNotMatch(html, /11\/10/);
});

test('지난 기록도 오늘 세트도 없으면 표를 그리지 않음', () => {
  assert.equal(setCompareHTML([], [], {}), '');
});

import {choiceRows} from '../quick-entry.js';
test('합쳐진 중복 머신(옛 ID)은 종목 카드에 한 장만', () => {
  const ex = 'exercise:아이소래터럴 체스트 프레스', w = (id, mid) => ({id, date: '2026-12-0' + id, gymName: 'G', exercises: [{exerciseId: ex, machineId: mid, sets: [{weight: 30, reps: 8}]}]});
  const db = {workouts: [w('1', 'bm:cybex:x'), w('2', 'bm:drax:y')]};
  const rows = choiceRows(db, {gymName: 'G'}, [{id: ex, name: '아이소래터럴 체스트 프레스'}], '', [], {'bm:cybex:x': 'bm:drax:y'});
  assert.deepEqual(rows.map(r => r.mid), ['bm:drax:y']);
});

import {restScreenHTML} from '../rest-screen.js';
test('같은 운동이라도 기구를 바꾸면 세트 번호는 그 기구에서 1부터', () => {
  const ex = 'exercise:아이소래터럴 체스트 프레스', set = (mid, i) => ({id: mid + i, exerciseId: ex, machineId: mid, weight: 40, reps: 8, unit: 'kg', completedAt: '2026-12-07T11:0' + i});
  const sets = [...Array.from({length: 7}, (_, i) => set('bm:drax:bench', i)), ...Array.from({length: 4}, (_, i) => set('bm:newtech:wide', i))];
  const s = {exerciseId: ex, machineId: 'bm:newtech:wide', sets, rest: {at: Date.now(), sec: 90}, next: {exerciseId: ex, machineId: 'bm:newtech:wide', weight: 40, reps: 8, unit: 'kg', kind: 'main'}};
  const html = restScreenHTML({settings: {}, workouts: []}, s, {selected: {id: ex, name: '아이소래터럴 체스트 프레스'}, machine: null, lastSession: () => null, exKeyOf: e => e.exerciseId});
  assert.match(html, /4세트/); assert.match(html, /5세트/); assert.doesNotMatch(html, /1[12]세트/);
});

import {brandMachinesAt} from '../machines-catalog.js';
test('케이블 푸시다운에 이 헬스장 케이블 크로스오버(사이벡스 FT360)도 나옴', () => {
  const shared = {gymMachines: [{gymName: 'G', modelId: 'bm:cybex:ft-360:ft-360-functional-trainer'}, {gymName: 'G', modelId: 'bm:newtech-wellness:cable-motion:multi-pulley'}]};
  const ids = brandMachinesAt(shared, 'G', 'exercise:케이블 푸시다운').map(m => m.id);
  assert.ok(ids.includes('bm:cybex:ft-360:ft-360-functional-trainer'), ids.join());
  assert.ok(ids.includes('bm:newtech-wellness:cable-motion:multi-pulley'));
});

import {sessionRowsHTML} from '../quick-entry.js';
test('이번 운동 목록: 같은 종목이어도 기구가 다르면 따로 줄, 지금 하는 중은 지금 기구에만', () => {
  const ex = 'exercise:아이소래터럴 체스트 프레스', set = mid => ({exerciseId: ex, machineId: mid, weight: 40, reps: 8, unit: 'kg', exercise: {name: '아이소래터럴 체스트 프레스'}});
  const s = {exerciseId: ex, machineId: 'n', sets: [...Array(7)].map(() => set('d')).concat([...Array(4)].map(() => set('n')))};
  const html = sessionRowsHTML(s, id => ({d: {manufacturer: 'DRAX(드랙스)', makerKo: '드랙스'}, n: {manufacturer: '뉴텍(Newtech Wellness)', makerKo: '뉴텍'}})[id]);
  assert.match(html, /드랙스[\s\S]*7세트/); assert.match(html, /뉴텍[\s\S]*4세트/);
  assert.equal((html.match(/지금 하는 중/g) || []).length, 1);
  assert.match(html, /뉴텍[^]*?4세트[^]*?지금 하는 중/);
});
