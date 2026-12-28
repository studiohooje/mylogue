import test from 'node:test';
import assert from 'node:assert/strict';
import {$s,$f} from '../app-state.js';
import {easyClick} from '../easy-input.js';
const go = () => easyClick({dataset: {ezMode: '0'}});
test('6.10.15 간편에서 자세히로 갈 때 식사 언제를 다시 묻지 않는다', () => {
  $f.today = () => '2026-12-27'; $f.render = () => {}; $s.db = {settings: {preferences: {inputMode: 'easy'}}, workouts: [], meals: [], body: []};
  $s.modal = 'quick-meal';
  for(const [m, want] of [[{date: '2026-12-27', time: '12:00'}, 'now'], [{date: '2026-12-27', time: '08:20', ezTouched: true}, 'past'], [{date: '2026-12-26', time: '12:00'}, 'past'], [{date: '2026-12-28', time: '12:00', when: 'plan'}, 'plan']]){
    $s.quickMeal = {rows: [], ...m}; go();
    assert.equal($s.quickMeal.when, want); assert.equal($s.quickMeal.time, m.time); assert.equal($s.quickMeal.detail, true);
  }
});
test('6.10.15 시작 전 직접 고른 종목은 이어지고, 알아서 채운 목록은 첫 화면부터', () => {
  $s.modal = 'quick-workout'; $f.allExercises = () => [{id: 'e1', name: '벤치프레스', part: '가슴'}, {id: 'e2', name: '스쿼트', part: '하체'}];
  const mk = from => ({date: '2026-12-27', sets: [], gymName: '', ez: {tab: 'after', cur: 0, from, items: ['e1', 'e2'].map(id => ({exerciseId: id, machineId: '', name: id, sets: 3, feel: 7, u: 'kg'}))}});
  $s.quickWorkout = mk(''); go(); assert.equal($s.quickWorkout.exerciseId, 'e1'); assert.deepEqual($s.quickWorkout.queue, ['e2']); assert.equal($s.quickWorkout.live, false);
  $s.quickWorkout = mk('w:1'); go(); assert.equal($s.quickWorkout.exerciseId, undefined); assert.equal($s.quickWorkout.live, undefined);
});
test('6.13.2 간편 슈퍼세트: 쉬는 중에 묶으면 짝 종목부터 번갈아, 세트를 다 하면 저절로 풀린다', () => {
  const ex = [{id: 'e1', name: '케이블 딥스', part: '가슴', kind: 'strength'}, {id: 'e2', name: '행잉 레그 레이즈', part: '복근', kind: 'strength'}, {id: 'e3', name: '스쿼트', part: '하체', kind: 'strength'}];
  $f.allExercises = () => ex; for(const k of ['syncRestNotice', 'recordHint', 'buzz', 'toast']) $f[k] = () => {}; $f.save = x => x; $s.restAsked = true; $s.modal = 'quick-workout'; globalThis.document ??= {querySelector: () => null, getElementById: () => null};
  const item = (id, sets) => ({exerciseId: id, machineId: '', name: id, sets, feel: 7, u: 'kg'});
  const s = $s.quickWorkout = {date: $f.today(), time: '10:00', gymName: '', live: true, sets: [], ez: {tab: 'live', going: true, cur: 0, from: '', items: [item('e1', 3), item('e3', 2)]}};
  const done = () => { $s.lastSetSave = 0; easyClick({id: 'ez-done', dataset: {}}); }, cur = () => s.ez.items[s.ez.cur].exerciseId;
  done(); done(); assert.equal(!!s.rest, true);
  easyClick({dataset: {ezSs: ''}}); easyClick({dataset: {ezPick: 'e2'}}); easyClick({dataset: {ezAddok: ''}});
  assert.equal(cur(), 'e2'); assert.equal(s.rest, null); assert.equal(s.ez.items[1].sets, 2, '남은 만큼만');
  done(); assert.equal(cur(), 'e1'); assert.equal(!!s.rest, true, '한 바퀴 돌면 쉰다');
  done(); assert.equal(cur(), 'e2'); assert.equal(s.rest, null, '사이엔 안 쉰다');
  done(); assert.equal(s.ss, null); assert.equal(cur(), 'e3'); assert.equal(!!s.rest, true);
  assert.deepEqual(s.sets.map(x => x.exerciseId), ['e1', 'e1', 'e2', 'e1', 'e2']);
  assert.deepEqual($s.db.workouts[0].exercises.map(e => e.supersetGroup), ['A', 'A']);
});
