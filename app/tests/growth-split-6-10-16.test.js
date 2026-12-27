import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {machineBreakdown} from '../reports.js';
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const set = (weight, o = {}) => ({weight, reps: 10, unit: 'kg', completed: true, ...o});
const db = {workouts: [
  {date: day(1), exercises: [{exerciseId: 'row', name: '로우', variant: 'low', machineId: 'a', sets: [set(60), set(25, {side: 'single'})]}]},
  {date: day(5), exercises: [{exerciseId: 'row', name: '로우', machineId: 'b', sets: [set(50), set(90, {completed: false})]}]},
  {date: day(6), exercises: [{exerciseId: 'row', name: '로우', machineId: 'c', sets: [set(90, {completed: false})]}]},
]};
test('같은 날 섞어 한 한쪽씩 세트도 따로 나뉨, 안 한 세트는 빠짐', () => {
  const r = Object.fromEntries(machineBreakdown(db, () => true, (id, e, s) => ({key: s.side || 'both', label: ''}), 28).map(x => [x.key, x]));
  assert.deepEqual([r.both.days, r.both.sets, r.both.topKg], [2, 2, 60]); assert.deepEqual([r.single.days, r.single.sets, r.single.topKg], [1, 1, 25]);
});
test('방식·기구로도 같은 계산, 끝낸 세트가 없는 기구는 줄이 없음', () => {
  assert.deepEqual(machineBreakdown(db, () => true, (id, e) => ({key: e.variant || 'base', label: ''}), 28).map(x => x.key).sort(), ['base', 'low']);
  assert.deepEqual(machineBreakdown(db, () => true, id => ({key: id, label: ''}), 28).map(x => x.key).sort(), ['a', 'b']);
});
test("'머신' 고르기 칸은 나눠 보기와 겹쳐 없앰", async () => {
  for (const f of ['app-pages.js', 'app.js']) assert.doesNotMatch(await readFile(new URL('../' + f, import.meta.url), 'utf8'), /analysisMachine|analysis-machine/);
});
