// 5.13.41 대표님(플러스 점검 B): 지난주 제안 → 이번 주 결과 — 같은 기록이면 늘 같은 제안, 해낸 것만 칭찬
import test from 'node:test';
import assert from 'node:assert/strict';
import {weekStats, focusFrom, weekFocus} from '../insight-engine.js';
const meal = (date, h = 12, p = 30) => ({id: date + h, date, name: '닭가슴살', calories: 300, protein: p, carbs: 10, fat: 5, loggedAt: `${date}T${String(h).padStart(2, '0')}:00:00`});
const wo = date => ({id: 'w' + date, date, exercises: [{name: '스쿼트', sets: [{weight: 60, reps: 10}]}]});

test('한 주 숫자: 식사 기록한 날·단백질 채운 날·운동한 날·밤 9시 넘어 먹은 날', () => {
  const db = {settings: {proteinGoal: 30}, meals: [meal('2026-11-16'), meal('2026-11-17', 22), meal('2026-11-17', 13, 5)], workouts: [wo('2026-11-18')]};
  assert.deepEqual(weekStats(db, '2026-11-16'), {meal: 2, protein: 2, work: 1, late: 1});
});

test('제안 고르기: 기록이 적으면 식사 기록부터, 그다음 단백질·운동·늦은 식사', () => {
  assert.deepEqual(focusFrom({meal: 3, protein: 1, work: 1, late: 0}), {key: 'meal', base: 3, target: 5});
  assert.deepEqual(focusFrom({meal: 7, protein: 2, work: 1, late: 0}), {key: 'protein', base: 2, target: 4});
  assert.deepEqual(focusFrom({meal: 7, protein: 6, work: 2, late: 0}), {key: 'work', base: 2, target: 3});
  assert.deepEqual(focusFrom({meal: 7, protein: 6, work: 4, late: 4}), {key: 'late', base: 4, target: 3});
});

test('지난주 제안을 해냈으면 칭찬, 이번 주 한 가지는 지난주 기록으로', () => {
  const days = (from, n) => Array.from({length: n}, (_, i) => { const d = new Date(`${from}T12:00:00`); d.setDate(d.getDate() + i); return d.toISOString().slice(0, 10); });
  const db = {settings: {}, meals: [...days('2026-11-16', 3), ...days('2026-11-23', 6)].map(d => meal(d)), workouts: days('2026-11-23', 2).map(wo)};
  const f = weekFocus(db, '2026-12-02');
  assert.equal(f.title, '지난주 한 가지를 해냈어요 — 식사 기록한 날 6일');
  assert.deepEqual(f.detail[0], ['지난주 한 가지', '식사 기록한 날 3일 → 5일']);
  assert.deepEqual(f.detail.at(-1), ['이번 주 한 가지', '운동한 날 2일 → 3일']);
});
