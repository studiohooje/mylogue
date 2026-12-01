// 5.13.36 식단 점수 안전장치 2·3차
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../diet-safety.js';

const meal = (date, hh, kcal, g) => ({id: `${date}-${hh}-${g}`, date, name: 'x', calories: kcal, mealGroupId: `${date}-${g}`, loggedAt: `${date}T${hh}:00`});
function db3(){ const meals = []; for(let i = 1; i <= 21; i++){ const d = S.addDays('2026-12-01', -i); meals.push(meal(d, '08:10', 500, 'a'), meal(d, '12:40', 700, 'b'), meal(d, '19:20', 700, 'c')); } return {meals, settings: {calorieGoal: 2000}, dayStates: {}}; }

test('G: 어제가 평소보다 2끼 이상 적고 목표 절반 아래면 일부만일 가능성', () => {
  const db = db3(); db.meals = db.meals.filter(m => m.date !== '2026-11-30'); db.meals.push(meal('2026-11-30', '12:40', 700, 'b'));
  assert.equal(S.usualMeals(db, '2026-11-30'), 3);
  assert.equal(S.likelyPartial(db, '2026-11-30', new Date('2026-12-01T09:00:00')), true);
  db.meals.push(meal('2026-11-30', '19:00', 300, 'c'));
  assert.equal(S.likelyPartial(db, '2026-11-30', new Date('2026-12-01T09:00:00')), false, '1끼만 적으면 아님');
});

test('F: 이번 주 칸(기록 없는 날만 빨강) · 연속 기록', () => {
  const db = db3(); db.meals = db.meals.filter(m => m.date !== '2026-11-27'); db.dayStates = {'2026-11-28': 'fasting'};
  const w = S.weekStrip(db, '2026-12-01');
  assert.deepEqual(w.map(x => x.k), ['ok', 'today', 'future', 'future', 'future', 'future', 'future']);
  const w2 = S.weekStrip(db, '2026-11-29');
  assert.deepEqual(w2.map(x => x.k), ['ok', 'ok', 'ok', 'ok', 'none', 'fast', 'ok']);
  assert.equal(S.recordStreak(db, '2026-12-01'), 3, '11/30·11/29·11/28(단식) → 11/27 없음에서 끊김');
});

test('I: 사흘 연속 목표 40% 아래면 확인, 단식으로 고른 날이 섞이면 아님', () => {
  const db = db3(); for(const d of ['2026-11-30', '2026-11-29', '2026-11-28']){ db.meals = db.meals.filter(m => m.date !== d); db.meals.push(meal(d, '12:00', 500, 'z')); }
  assert.deepEqual(S.lowIntakeRun(db, '2026-12-01', new Date('2026-12-01T10:00:00')), ['2026-11-30', '2026-11-29', '2026-11-28']);
  db.dayStates['2026-11-29'] = 'fasting';
  assert.equal(S.lowIntakeRun(db, '2026-12-01', new Date('2026-12-01T10:00:00')), null);
});

test('E: 평소 식사 시각과 다음 알림(평소 + 1시간, 이미 적었으면 내일)', () => {
  const db = db3();
  assert.deepEqual(Object.values(S.usualMealTimes(db, '2026-12-01')).map(S.hhmm), ['08:10', '12:40', '19:20']);
  const now = new Date('2026-12-01T11:00:00');
  assert.equal(S.nextMealReminder(db, 'lunch', now), new Date('2026-12-01T13:40:00').getTime());
  db.meals.push(meal('2026-12-01', '12:00', 600, 'l'));
  assert.equal(S.nextMealReminder(db, 'lunch', now), new Date('2026-12-02T13:40:00').getTime());
});

test('5.13.38 기록 줄: 보고 있는 날이 든 주를, 오늘 기준으로(지난주는 미래 칸 없음)', async () => {
  const S = await import('../diet-safety.js');
  const db = {meals: [{date: '2026-11-24', name: 'a', loggedAt: '2026-11-24T03:00:00Z'}], dayStates: {}, settings: {}};
  const w = S.weekStrip(db, '2026-11-25', '2026-12-01');
  assert.equal(w[0].date, '2026-11-23'); assert.equal(w[6].date, '2026-11-29');
  assert.equal(w[1].k, 'ok'); assert.equal(w[0].k, 'pre', '처음 기록 전'); assert.equal(w[2].k, 'none'); assert.ok(!w.some(x => x.k === 'future' || x.k === 'today'));
});

test('5.13.38 A: 처음 기록한 날보다 앞선 날은 빨강(none)이 아니라 pre', async () => {
  const S = await import('../diet-safety.js');
  const db = {meals: [{date: '2026-12-01', name: 'a', loggedAt: '2026-12-01T03:00:00Z'}], dayStates: {}, settings: {}};
  const w = S.weekStrip(db, '2026-12-02', '2026-12-02');
  assert.equal(w[0].k, 'pre'); assert.equal(w[1].k, 'ok'); assert.equal(w[2].k, 'today');
  assert.ok(S.weekStrip({meals: [], settings: {}}, '2026-12-02').slice(0, 2).every(x => x.k === 'pre'), '기록이 없으면 지난 날 모두 빈칸');
});
