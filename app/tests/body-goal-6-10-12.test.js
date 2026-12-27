import test from 'node:test';
import assert from 'node:assert/strict';
import {newBodyGoal, setGoalMode, setGoalValue, pickDir, saveBodyGoal, toggleFix, compGoal, goalKg, solveGoal, bodyGoalHTML} from '../body-goal.js';
import {bodyOverviewHTML} from '../body-flow.js';
const T = '2026-12-27', ib = {id: 'i', date: '2026-12-23', weight: 78.5, bodyFatPct: 22.9, bodyFatMass: 18, skeletalMuscle: 34.2, measure: 'inbody', source: 'inbody'};
const mk = (settings = {}, body = [ib, {id: 'w', date: T, weight: 78.4}]) => ({body, meals: [], workouts: [], settings: {goalWeight: 73, ...settings}});

test('6.10.12 체중만 → 체성분까지: 목표 체중을 이어받고 체지방률이 따라온다', () => {
  const st = newBodyGoal(mk()); assert.equal(st.mode, 'weight'); assert.equal(st.w, 73);
  setGoalMode(st, 'comp'); assert.deepEqual([st.w, st.f, st.m], [73, 17.1, 34.2]);
  setGoalValue(st, 'm', 36); setGoalValue(st, 'f', 15); assert.deepEqual([st.w, st.f, st.m], [75, 15, 36], '자동이던 체지방률을 움직이면 체중이 자동');
  setGoalValue(st, 'f', 999); assert.equal(st.f, 15, '있을 수 없는 값은 무시'); setGoalValue(st, 'f', 'abc'); assert.equal(st.f, 15);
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
test('6.10.13 하나를 만지면 둘을 제안, 둘을 만지면 하나가 자동 — 82kg·41kg은 순서와 상관없이 같은 값', () => {
  const go = seq => { const st = newBodyGoal(mk()); setGoalMode(st, 'comp'); for(const [k, v] of seq) setGoalValue(st, k, v, true); return st; };
  assert.deepEqual(go([]).fix, ['w'], '정해 둔 체중은 고정으로');
  const a = go([['w', 82], ['m', 41]]), b = go([['m', 41], ['w', 82]]);
  assert.deepEqual([a.w, a.f, a.m], [82, 11.5, 41]); assert.deepEqual([b.w, b.f, b.m], [82, 11.5, 41]);
  setGoalValue(a, 'f', 12, true); assert.deepEqual(a.fix, ['m', 'f']); assert.ok(Math.abs(a.w - 82) < 1);
  const c = go([['m', 41]]); assert.equal(c.m, 41, '적은 값은 살린다'); assert.deepEqual(c.fix, ['m']); assert.match(c.note, /체중도 자동으로/); assert.ok(c.w > 82);
  const d = go([]); setGoalValue(d, 'm', 41); assert.equal(d.m, 34.2, '막대는 멈춘다'); assert.match(d.note, /여기까지/);
  const e = go([]); toggleFix(e, 'w'); assert.deepEqual(e.fix, []); setGoalValue(e, 'f', 18); assert.deepEqual([e.fix, e.m], [['f'], 34.2]); assert.ok(e.w < 78.5); toggleFix(e, 'm'); assert.deepEqual(e.fix, ['f', 'm']);
  const low = go([['w', 60]]); assert.equal(low.f, 8, '많이 줄이면 지방 하한에서 멈추고 근육이 준다'); assert.ok(low.m < 34.2);
});
test('6.10.13 큰 방향만 고르면 모두 자동, 추천은 몸을 보고 정한다', () => {
  const p = {sex: 'male', heightCm: 176}, st = newBodyGoal(mk({goalWeight: null, nutritionProfile: p}));
  assert.equal(st.dir, 'lose', 'BMI 25 → 빼기'); assert.equal(st.w, 74.5);
  const x = newBodyGoal(mk({goalWeight: null, nutritionProfile: p})); x.own = false; setGoalMode(x, 'comp'); assert.equal(x.dir, 'cut', '체지방 22.9% 남성 → 지방 빼기'); assert.deepEqual([x.fix.length, x.m], [0, 34.2]); assert.equal(x.f, 17.9);
  const w = [0, 1, 2].map(i => { pickDir(x, 'cut', i); return x.w; }); assert.ok(w[0] > w[1] && w[1] > w[2]);
  pickDir(x, 'up', 1); assert.deepEqual([x.f, x.m], [22.9, 36.2]); assert.ok(x.w > 78.5);
  pickDir(x, 'both', 1); assert.deepEqual([x.f, x.m], [18.9, 35.2]);
  const html = bodyGoalHTML(x); assert.match(html, /data-bg-dir="rec"/); assert.match(html, /확실하게/);
  const slim = newBodyGoal(mk({goalWeight: null, nutritionProfile: {sex: 'male', heightCm: 176}}, [{id: 'w', date: T, weight: 58}])); assert.equal(slim.dir, 'keep'); pickDir(slim, 'lose', 2); assert.ok(slim.w / 1.76 ** 2 >= 18.5, '추천은 저체중을 만들지 않는다');
  const teen = newBodyGoal(mk({goalWeight: null, nutritionProfile: {...p, age: 17}})); assert.equal(teen.dir, 'keep');
  setGoalValue(x, 'm', 36); assert.equal(x.dir, '', '숫자를 만지면 큰 방향 표시는 꺼진다');
  const db = mk(), s = newBodyGoal(db); setGoalMode(s, 'comp'); setGoalValue(s, 'm', 35); const again = newBodyGoal({...db, settings: saveBodyGoal(db.settings, s)}); assert.deepEqual(again.fix.sort(), ['m', 'w'], '고정한 것을 기억');
});
