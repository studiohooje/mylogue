// 5.16.0 대표님: 하체 다음다음 날 또 하체 — 순서와 다르게 한 날의 건너뛴 차례가 줄 앞에 쌓이던 것
import test from 'node:test';
import assert from 'node:assert/strict';
import {forecast, slotTitle} from '../workout-rotation.js';

const S = (id, ...parts) => ({id, parts, items: []});
const W = (date, parts) => ({id: date, date, exercises: parts.map(p => ({name: p, part: p, kind: 'strength', sets: [{weight: 10, reps: 10, completed: true}, {weight: 10, reps: 10, completed: true}]}))});
const slots = () => [S('A', '가슴', '삼두'), S('B', '등', '이두'), S('C', '하체'), S('D', '어깨', '가슴'), S('E', '등', '이두'), S('F', '하체', '어깨')];
const rot = (days = {}) => ({on: true, mode: 'mix', slots: slots(), fixed: {0: 'rest', 3: 'rest'}, off: [], restMust: true, start: '2026-12-01', startIdx: 0, days});
const titles = f => Object.keys(f).sort().filter(d => !f[d].rest && f[d].slot).map(d => slotTitle(f[d].slot));

test('순서와 다르게 여러 날 해도 예정은 순서대로 이어지고 하체가 하루 걸러 나오지 않는다', () => {
  const db = {settings: {schedule: {rot: rot()}}, workouts: [W('2026-12-01', ['등', '이두']), W('2026-12-02', ['하체', '어깨']), W('2026-12-03', ['가슴', '삼두']), W('2026-12-04', ['등', '이두']), {id: 'r5', date: '2026-12-05', rest: true}, W('2026-12-07', ['가슴', '어깨']), W('2026-12-08', ['등', '이두'])]};
  const f = forecast(db, '2026-12-08', 24), t = titles(f);
  assert.deepEqual(t.slice(0, 7), ['하체·어깨', '가슴·삼두', '등·이두', '하체', '어깨·가슴', '등·이두', '하체·어깨']);
  const legs = Object.keys(f).sort().filter(d => f[d].slot?.parts?.includes('하체')).map(d => Number(d.slice(8)));
  for(let i = 1; i < legs.length; i++) assert.ok(Math.abs(legs[i] - legs[i - 1]) >= 3 || legs[i] < legs[i - 1], `하체 ${legs[i - 1]}일 → ${legs[i]}일`);
});
test('하루만 바꿔 한 것은 다음 날 건너뛴 차례로 이어진다', () => {
  const db = {settings: {schedule: {rot: {...rot(), fixed: {}}}}, workouts: [W('2026-12-01', ['가슴', '삼두']), W('2026-12-02', ['하체'])]}; // 등·이두(B)를 건너뛰고 하체(C)
  assert.equal(titles(forecast(db, '2026-12-02', 3))[0], '등·이두');
});
