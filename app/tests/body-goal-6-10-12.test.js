import test from 'node:test';
import assert from 'node:assert/strict';
import {newBodyGoal, setGoalMode, setGoalValue, presetGoal, saveBodyGoal, compGoal, goalKg, solveGoal, bodyGoalHTML} from '../body-goal.js';
import {bodyOverviewHTML} from '../body-flow.js';
const T = '2026-12-27', ib = {id: 'i', date: '2026-12-23', weight: 78.5, bodyFatPct: 22.9, bodyFatMass: 18, skeletalMuscle: 34.2, measure: 'inbody', source: 'inbody'};
const mk = (settings = {}, body = [ib, {id: 'w', date: T, weight: 78.4}]) => ({body, meals: [], workouts: [], settings: {goalWeight: 73, ...settings}});

test('6.10.12 체중만 → 체성분까지: 목표 체중을 이어받고 체지방률이 따라온다', () => {
  const st = newBodyGoal(mk()); assert.equal(st.mode, 'weight'); assert.equal(st.w, 73);
  setGoalMode(st, 'comp'); assert.deepEqual([st.w, st.f, st.m], [73, 17.1, 34.2]);
  setGoalValue(st, 'm', 36); setGoalValue(st, 'f', 15); assert.deepEqual([st.w, st.f, st.m], [75, 15, 36], '자동이던 체지방률을 움직이면 체중이 자동');
  presetGoal(st, 'keep'); assert.deepEqual([st.w, st.m], [78.5, 35.2]);
  setGoalValue(st, 'f', 999); assert.equal(st.f, 20.6, '있을 수 없는 값은 무시'); setGoalValue(st, 'f', 'abc'); assert.equal(st.f, 20.6);
  assert.equal(solveGoal({w: 40, m: 40}, 'f', 0.77), null);
});
test('6.10.12 저장하면 고른 쪽이 목표, 체중만으로 되돌리면 체성분 목표는 사라진다', () => {
  const db = mk(), st = newBodyGoal(db); setGoalMode(st, 'comp');
  const d2 = {...db, settings: saveBodyGoal(db.settings, st)};
  assert.deepEqual(compGoal(d2), {weight: 73, fatPct: 17.1, muscle: 34.2}); assert.equal(newBodyGoal(d2).mode, 'comp');
  const html = bodyOverviewHTML(d2, {today: T}); assert.match(html, /목표 34\.2kg/); assert.match(html, /목표 12\.5kg/); assert.match(html, /목표 17\.1%/);
  const s2 = newBodyGoal(d2); setGoalMode(s2, 'weight'); const d3 = {...d2, settings: saveBodyGoal(d2.settings, s2)};
  assert.equal(compGoal(d3), null); assert.equal(goalKg(d3), 73); assert.doesNotMatch(bodyOverviewHTML(d3, {today: T}), /ib-aim/);
});
test('6.10.12 페이즈 중이면 페이즈 목표도 같이 바뀌고, 너무 빠르거나 방향이 다르면 막는다', () => {
  const phase = {type: 'diet', start: '2026-12-01', weeks: 12, startWeight: 79, target: {loseKg: 5, weight: 74}, perWeek: -5 / 12};
  const db = mk({phase}), st = newBodyGoal(db); assert.equal(st.w, 74, '페이즈 목표가 먼저');
  setGoalMode(st, 'comp'); setGoalValue(st, 'w', 73); const s = saveBodyGoal(db.settings, st);
  assert.equal(goalKg({...db, settings: s}), 73); assert.equal(s.phase.target.loseKg, 6); assert.equal(s.phase.perWeek, -0.5); assert.equal(s.phase.target.fatPct, st.f);
  assert.equal(compGoal({...db, settings: {...s, phase}}), null, '새 페이즈로 목표 체중이 달라지면 예전 체성분 목표는 쉰다');
  const w = v => { const x = newBodyGoal(db); setGoalValue(x, 'w', v); return () => saveBodyGoal(db.settings, x); };
  assert.throws(w(80), /방향이 달라요/); assert.throws(w(60), /너무 빨라요/);
});
test('6.10.12 저체중·보호 대상은 막고, 인바디가 없으면 체성분까지는 회색 + 이유', () => {
  const thin = mk({nutritionProfile: {heightCm: 176}}), st = newBodyGoal(thin); setGoalValue(st, 'w', 56); assert.throws(() => saveBodyGoal(thin.settings, st), /저체중/); assert.match(bodyGoalHTML(st), /type="submit" disabled/);
  const preg = mk({nutritionProfile: {cautions: ['pregnant']}}); assert.throws(() => saveBodyGoal(preg.settings, newBodyGoal(preg)), /임신/);
  const no = newBodyGoal(mk({}, [{id: 'w', date: T, weight: 78.4}])); setGoalMode(no, 'comp'); assert.equal(no.mode, 'weight'); assert.match(bodyGoalHTML(no), /disabled>체성분까지/); assert.match(bodyGoalHTML(no), /한 번 적으면/);
  assert.equal(newBodyGoal({}).w, 60);
});
