// 5.18.21 대표님: 무게·횟수·방식 칸은 어디서나 같은 모양 — 쉬는 화면도 세트 입력처럼 '방식 · 머신' 알약, 단위·횟수 칩
import test from 'node:test';
import assert from 'node:assert/strict';
import {quickWorkoutHTML} from '../quick-entry.js';
import {variantGroups} from '../muscle-load.js';
import {EXERCISE_CATALOG} from '../catalog.js';

const row = EXERCISE_CATALOG.find(x => x.name === '아이소래터럴 로우');
const db = {settings: {gyms: [], restMode: 'alarm'}, workouts: [], machines: [], meals: []};
const s = {date: '2026-12-11', gymName: '', targets: ['웨이트'], title: '', query: '', exerciseId: row.id, machineId: '', sets: [{id: 'a', exerciseId: row.id, machineId: '', weight: 20, reps: 10, unit: 'kg', type: '본세트', completedAt: '2026-12-11T07:20'}], editIndex: -1, workoutId: 'w', live: true, rest: {at: Date.now(), target: 90}, next: {exerciseId: row.id, machineId: '', weight: 20, reps: 10, unit: 'kg', kind: 'main', side: 'both', changed: false}};

test('쉬는 화면 다음 세트: 세트 입력과 같은 방식 알약 → 같은 방식 창(그립 묶음·당기는 높이)', () => {
  const h = quickWorkoutHTML(db, {...s, restPanel: 'weight', restCfg: 'set'}, EXERCISE_CATALOG); // 2026-12-15 방식·머신은 구석 ⚙ 안
  assert.match(h, /data-rest-fam-open/);
  assert.match(h, /data-rest-mach-open="weight"/);
  assert.match(h, /id="rest-conv"/);
  const o = quickWorkoutHTML(db, {...s, restPanel: 'weight', restCfg: 'set', restFamOpen: true}, EXERCISE_CATALOG);
  assert.match(o, /data-rest-ex="exercise:와이드 그립 머신 로우"/);
  assert.match(o, /data-rest-variant="high"/);
  assert.doesNotMatch(o, /data-q-pillclose/);
});

test('방금 세트 고치기: 무게 단위 고르기·횟수 칩도 세트 입력과 같게', () => {
  const h = quickWorkoutHTML(db, {...s, restPanel: 'fix'}, EXERCISE_CATALOG);
  assert.match(h, /data-rest-fix-unit="lb"/);
  assert.match(h, /data-rest-reps="12"/);
});

test("'로우'(당기기)를 '낮게'로 읽지 않는다", () => {
  assert.ok(variantGroups(row).some(g => g.dim === '당기는 높이'));
  assert.ok(!variantGroups(EXERCISE_CATALOG.find(x => x.name === '하이 로우 머신')).some(g => g.dim === '당기는 높이'));
});

test('쉬는 화면 머신 창도 세트 입력과 같은 창: 묶음 제목·＋ 이 헬스장에 머신 추가', () => {
  const sc = EXERCISE_CATALOG.find(x => x.name === '시티드 케이블 로우');
  const st = {...s, exerciseId: sc.id, sets: [{...s.sets[0], exerciseId: sc.id}], next: {...s.next, exerciseId: sc.id}, restPanel: 'weight', restMachOpen: true};
  const h = quickWorkoutHTML(db, st, EXERCISE_CATALOG);
  assert.match(h, /data-rest-mach=""/);
  assert.match(h, /일반 머신 · 어느 헬스장이나/);
  assert.match(h, /data-q-madd>＋ 이 헬스장에 머신 추가/);
  assert.match(h, /data-rest-mach-close/);
  assert.match(quickWorkoutHTML(db, {...st, machAdd: {q: ''}}, EXERCISE_CATALOG), /머신 추가/);
});
