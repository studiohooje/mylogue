// 6.13.1 대표님: 한쪽씩이 안 되는 운동에 '한쪽씩'이 따라오지 않게 · 세트 번호 옆 태그를 누르면 방식을 바꾼다
import test from 'node:test';
import assert from 'node:assert/strict';
import {quickWorkoutHTML,choiceRows} from '../quick-entry.js';
import {keepSide,editModes} from '../rest-screen.js';
import {EXERCISE_CATALOG} from '../catalog.js';
const by = n => EXERCISE_CATALOG.find(x => x.name === n), face = by('페이스 풀'), lat = by('랫 풀다운') || by('아이소래터럴 로우');
const db = {settings: {gyms: [], restMode: 'alarm'}, workouts: [], machines: [], meals: []};
const S = (ex, o = {}) => ({date: '2026-12-29', gymName: '', targets: ['웨이트'], title: '', query: '', exerciseId: ex.id, machineId: '', sets: [], editIndex: -1, editing: true, workoutId: 'w', live: true, weight: 50, reps: 15, unit: 'kg', side: 'both', ...o});

test('고를 수 없는 한쪽씩은 양쪽 함께로, 되는 운동·이름부터 한쪽인 운동은 그대로', () => {
  assert.equal(keepSide('single', face, {sides: ['both', 'single'], load: 'stack'}), 'both');
  assert.equal(keepSide('single', by('덤벨 컬') || {name: '덤벨 컬', equipment: '덤벨'}, null), 'single');
  assert.equal(keepSide('single', {name: '원암 덤벨 로우', equipment: '덤벨'}, null), 'single');
  assert.deepEqual(editModes('single', face, null), ['both', 'single']);
  assert.deepEqual(editModes('both', face, null), []);
});
test('페이스 풀 세트 칸에 한쪽씩 표시가 없다', () => {
  assert.doesNotMatch(quickWorkoutHTML(db, S(face, {side: 'single'}), EXERCISE_CATALOG), /한쪽씩/);
});
test('종목 고르기에서 예전 한쪽씩 기록 때문에 줄이 나뉘지 않는다(최근 것이 먼저)', () => {
  const W = (date, side, machineId) => ({id: date, date, gymName: 'G', exercises: [{exerciseId: face.id, name: face.name, machineId, sets: [{weight: 1, reps: 1, ...(side ? {side} : {})}]}]});
  const rows = choiceRows({...db, workouts: [W('2026-12-01', '', 'm1'), W('2026-12-02', 'single', 'm1'), W('2026-12-03', '', 'm2')]}, {gymName: 'G'}, [face], '');
  assert.deepEqual(rows.map(r => [r.mid, r.side]), [['m2', 'both'], ['m1', 'both']]);
});
test('세트 번호 옆 태그: 고른 방식이 보이고 누르면 방식 창, 위쪽 알약과 겹치지 않는다', () => {
  const h = quickWorkoutHTML(db, S(lat, {variants: {[`${lat.id}|`]: 'high'}}), EXERCISE_CATALOG);
  assert.equal(h.match(/data-q-famopen/g).length, 1);
  assert.match(h, /1세트 <button[^>]*q-way[^>]*data-q-famopen/);
});
test('끝낸 세트 고치기에도 방식 태그가 있고, 고르던 방식이 보인다', () => {
  const row = {id: 'a', exerciseId: lat.id, machineId: '', weight: 20, reps: 10, unit: 'kg', type: '본세트', completedAt: '2026-12-29T07:20'};
  const s = S(lat, {editing: false, sets: [row], rest: {at: Date.now(), target: 90}, restPanel: 'fix', next: {exerciseId: lat.id, machineId: '', weight: 20, reps: 10, unit: 'kg', kind: 'main', side: 'both'}});
  assert.match(quickWorkoutHTML(db, s, EXERCISE_CATALOG), /1세트 고치기 <button[^>]*data-rest-fixfam/);
  const h = quickWorkoutHTML(db, {...s, fixDraft: {rowId: 'a', weight: 20, reps: 10, open: true}}, EXERCISE_CATALOG);
  assert.match(h, /data-rest-fix(var|ex)=/);
});
test('종목 고르는 화면: 이번 운동은 접혀 있고 누르면 펼쳐진다', () => {
  const row = {id: 'a', exerciseId: lat.id, machineId: '', weight: 20, reps: 10, unit: 'kg', type: '본세트', completedAt: '2026-12-29T07:20', exercise: lat};
  const s = S(lat, {exerciseId: '', editing: false, sets: [row]});
  const h = quickWorkoutHTML(db, s, EXERCISE_CATALOG);
  assert.match(h, /data-q-pickedopen aria-expanded="false"/); assert.doesNotMatch(h, /qp-rows/);
  assert.match(quickWorkoutHTML(db, {...s, pickedOpen: true}, EXERCISE_CATALOG), /qp-rows/);
});
test('쉬는 화면에 슈퍼세트 버튼: 안 묶었을 때만, 끝낸 세트 고칠 때는 없음', () => {
  const row = {id: 'a', exerciseId: lat.id, machineId: '', weight: 20, reps: 10, unit: 'kg', type: '본세트', completedAt: '2026-12-29T07:20'};
  const s = S(lat, {editing: false, sets: [row], rest: {at: Date.now(), target: 90}, next: {exerciseId: lat.id, machineId: '', weight: 20, reps: 10, unit: 'kg', kind: 'main', side: 'both'}});
  const has = x => /data-ss-open/.test(quickWorkoutHTML(db, x, EXERCISE_CATALOG));
  assert.equal(has(s), true); assert.equal(has({...s, restPanel: 'fix'}), false);
  assert.equal(has({...s, ss: {members: [{exerciseId: lat.id}, {exerciseId: face.id}], round: 1, done: [], skip: [], ended: [], gap: 0}}), false);
});
test('6.13.3 페이스 풀은 어깨(등에서도 찾힘), 2026-12-29 기록부터만 등 → 어깨', async () => {
  const {moveOwnMachines} = await import('../domain.js');
  assert.equal(face.part, '어깨'); assert.deepEqual(face.alsoParts, ['등']);
  const w = date => ({id: date, date, exercises: [{exerciseId: face.id, name: '페이스 풀', part: '등', sets: []}, {exerciseId: lat.id, name: lat.name, part: '등', sets: []}]});
  const db = {workouts: [w('2026-12-28'), w('2026-12-29')]}, m = moveOwnMachines(db);
  assert.equal(m.workouts[0], db.workouts[0]);
  assert.deepEqual(m.workouts[1].exercises.map(e => e.part), ['어깨', '등']);
  assert.equal(moveOwnMachines(m), m);
});
test('2026-12-30 덤벨 풀오버: 등(가슴에서도 찾힘), 한 개 무게 그대로, 케이블 기록을 빌려 오지 않음', async () => {
  const {moveOwnMachines, workoutTotals} = await import('../domain.js'), {pastOrNear} = await import('../quick-entry.js');
  const po = by('덤벨 풀오버'), arm = by('스트레이트 암 풀다운'), mac = by('풀오버 머신'), st = [{weight: 20, reps: 10, unit: 'kg', completed: true}];
  assert.equal(po.part, '등'); assert.deepEqual(po.alsoParts, ['가슴']);
  assert.equal(workoutTotals({exercises: [{...po, exerciseId: po.id, sets: st}]}).volume, 200);
  const w = date => ({id: date, date, exercises: [{exerciseId: po.id, name: po.name, part: '가슴', sets: []}]});
  assert.deepEqual(moveOwnMachines({workouts: [w('2026-12-29'), w('2026-12-30')]}).workouts.map(x => x.exercises[0].part), ['가슴', '등']);
  const db = {settings: {}, workouts: [{id: 'a', date: '2026-12-15', exercises: [{...arm, exerciseId: arm.id, sets: st}]}]}, s = id => ({exerciseId: id, date: '2026-12-30', sets: []});
  assert.deepEqual(pastOrNear(db, s(po.id)), []); assert.deepEqual(pastOrNear(db, s(mac.id)), []); assert.equal(pastOrNear(db, s(arm.id)).length, 1);
});
test('2026-12-30 마일로 목표는 같은 기구 기록으로만', async () => {
  const {miloLine} = await import('../quick-entry.js'), {cloudState} = await import('../cloud-sync.js'), {lastSession} = await import('../quick-entry.js');
  const arm = by('스트레이트 암 풀다운'), db = {settings: {}, workouts: [{id: 'a', date: '2026-12-15', exercises: [{...arm, exerciseId: arm.id, machineId: 'A', sets: [{weight: 57.5, reps: 10, unit: 'kg', completed: true}]}]}]};
  const s = m => ({exerciseId: arm.id, machineId: m, date: '2026-12-30', sets: []});
  const was = {...cloudState}; Object.assign(cloudState, {approval: 'approved', plan: 'plus'});
  assert.equal(lastSession(db, s('B')), null); assert.equal(lastSession(db, s('A')).sets[0].weight, 57.5); assert.equal(lastSession(db, s('')).sets[0].weight, 57.5);
  try { assert.match(miloLine(db, s('A')), /57\.5kg/); assert.equal(miloLine(db, s('B')), ''); } finally { Object.assign(cloudState, was); }
});
