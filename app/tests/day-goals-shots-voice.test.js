import test from 'node:test';import assert from 'node:assert/strict';
import {goalsOn, dayGoalInfo, planFromSettings, applyMacroPlan, newDayGoals} from '../macro-plan.js';
import {isShot, cleanDose, shotsOn, withShot, shotMarks, shotName} from '../shots.js';
import {cleanEvent} from '../schedule-plan.js';
import {scoreBasis} from '../score-lock.js';
import {saidWhen, saidWorkoutAt} from '../voice-input.js';

const S = {calorieGoal: 2100, carbsGoal: 230, proteinGoal: 150, fatGoal: 60, dayGoals: {days: [1, 3, 5], plus: 240}};
// 2026-12-28 월 ~ 2027-01-03 일
const WEEK = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
test('요일 목표: 한 주 평균은 그대로, 탄수화물만 바뀐다', () => {
  const g = WEEK.map(d => goalsOn(S, d));
  assert.deepEqual(g.map(x => x.calorieGoal), [2340, 1920, 2340, 1920, 2340, 1920, 1920]);
  assert.equal(g.reduce((a, x) => a + x.calorieGoal, 0), 2100 * 7);
  assert.equal(g[0].carbsGoal, 290); assert.equal(g[1].carbsGoal, 185);
  assert.ok(g.every(x => x.proteinGoal === 150 && x.fatGoal === 60));
  assert.equal(goalsOn(goalsOn(S, WEEK[0]), WEEK[0]).calorieGoal, 2340, '두 번 불러도 같음');
});
test('요일 목표: 안 쓰거나 0일·7일이면 매일 같게, 쉬는 날은 800kcal·탄수 0 아래로 안 감', () => {
  for(const dayGoals of [undefined, null, {days: [], plus: 200}, {days: [0, 1, 2, 3, 4, 5, 6], plus: 200}]) assert.equal(goalsOn({...S, dayGoals}, WEEK[0]).calorieGoal, 2100);
  const low = dayGoalInfo({calorieGoal: 1200, carbsGoal: 60, dayGoals: {days: [1, 2, 3, 4, 5, 6], plus: 900}});
  assert.ok(low.rest >= 800); assert.ok(goalsOn({calorieGoal: 1200, carbsGoal: 60, dayGoals: {days: [1, 2, 3, 4, 5, 6], plus: 900}}, WEEK[6]).carbsGoal >= 0);
});
test('요일 목표: 저장하고 다시 열면 그대로, 매일 같게로 바꾸면 지워진다', () => {
  const p = {...planFromSettings({calorieGoal: 2100, carbsGoal: 230, proteinGoal: 150, fatGoal: 60}), dayGoals: newDayGoals(2100, ['2', '4'])};
  const s = applyMacroPlan({}, p, 80); assert.deepEqual(s.dayGoals, {days: [2, 4], plus: 240}); assert.equal(s.macroPlan.dayGoals, undefined);
  assert.deepEqual(planFromSettings(s).dayGoals, s.dayGoals);
  assert.equal(applyMacroPlan(s, {...planFromSettings(s), dayGoals: null}, 80).dayGoals, null);
});
test('요일 목표: 점수 기준도 그날 목표', () => {
  assert.equal(scoreBasis({settings: S}, WEEK[0]).calorieGoal, 2340); assert.equal(scoreBasis({settings: S}, WEEK[1]).calorieGoal, 1920);
});
test('주사: 용량 확인과 일정 저장', () => {
  assert.equal(cleanDose('0,25mg'), 0.25); assert.equal(cleanDose(''), null); assert.throws(() => cleanDose('많이')); assert.throws(() => cleanDose('-1')); assert.throws(() => cleanDose('0.0001'));
  const e = cleanEvent({kind: 'med', title: 'GLP-1 주사', date: WEEK[0], dose: '0.5'}); assert.equal(e.dose, 0.5); assert.ok(isShot(e));
  assert.equal(shotName(e), 'GLP-1 0.5mg'); assert.ok(!isShot({kind: 'med', title: '비타민'}));
});
test('주사: 맞은 기록은 일정을 지워도 남고, 용량이 바뀐 날에만 이름표', () => {
  const x = (date, dose) => ({date, ev: 'a', title: 'GLP-1', dose, at: '09:00'}), shots = [x('2026-12-01', .25), x('2026-12-08', .25), x('2026-12-15', .5)], db = {settings: {schedule: {shots}}};
  assert.equal(shotsOn(db, '2026-12-08', []).length, 1); assert.equal(shotsOn(db, '2026-12-08', [{id: 'a', kind: 'med', title: 'GLP-1'}]).length, 1, '일정과 두 줄로 겹치지 않음');
  assert.equal(shotsOn(db, '2026-12-22', [{id: 'a', kind: 'med', title: 'GLP-1'}])[0].done, false);
  assert.equal(withShot(shots, x('2026-12-08', .5)).length, 3);
  const m = shotMarks(db, '2026-12-01', '2026-12-29'); assert.deepEqual(m.map(y => y.label), ['0.25mg', '', '0.5mg']); assert.equal(m[2].at, .5);
  assert.deepEqual(shotMarks(db, '2026-12-05', '2026-12-29').map(y => y.label), ['', '0.5mg']);
});
test('말로 기록: 때를 말했을 때만 시각이 바뀐다', () => {
  const s = {date: '2026-01-10', time: '20:00', when: 'now'}, it = {date: '2026-01-09', slot: '점심', loggedAt: '2026-01-09T12:30:00'};
  assert.equal(saidWhen(s, it, '김밥 한 줄 먹었어', '2026-01-10'), null);
  assert.deepEqual(saidWhen(s, it, '어제 점심에 김밥', '2026-01-10'), {date: '2026-01-09', time: '12:30', when: 'past', slot: '점심'});
  assert.equal(saidWhen(s, it, '점심에 김밥', '2026-01-10').date, '2026-01-10');
});
test('말로 기록: 운동도 말한 날·시각으로', () => {
  const s = {date: '2026-01-10'}, d = {date: '2026-01-09', loggedAtTime: '19:30'};
  assert.equal(saidWorkoutAt(s, d, '벤치프레스 60키로 10개'), null);
  assert.equal(saidWorkoutAt(s, d, '어제 저녁에 벤치프레스'), '2026-01-09T19:30');
  assert.equal(saidWorkoutAt(s, d, '저녁에 벤치프레스'), '2026-01-10T19:30');
  assert.match(saidWorkoutAt(s, d, '어제 벤치프레스'), /^2026-01-09T/);
});
test('6.12.0 달력 첫 주·마지막 주를 앞뒤 달 날짜로 채운다(해가 바뀌어도)', async () => {
  const {monthCalendarHTML} = await import('../schedule-plan.js');
  const days = m => [...monthCalendarHTML({body: [], meals: [], workouts: [], settings: {}}, `${m}-01`, '2026-12-28', m).matchAll(/class="c( out)?[^"]*" data-calendar="([^"]+)"/g)].map(x => (x[1] ? '~' : '') + x[2]);
  const dec = days('2026-12'); assert.equal(dec.length, 35); assert.equal(dec[0], '~2026-11-29'); assert.equal(dec[2], '2026-12-01'); assert.equal(dec[34], '~2027-01-02');
  const feb = days('2026-02'); assert.equal(feb.length, 28); assert.ok(feb.every(x => x[0] !== '~'), '딱 맞는 달은 덧붙이지 않음');
});
