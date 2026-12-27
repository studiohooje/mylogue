// 2026-11-28 5.9.5: 생고기 덩이·닭다리 개, 크기 묶기(피자 R·L), 코치로그 센터 장부·꺼 둔 동작·당겨 끝낸 시각
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {countUnitFor} from '../portion-dict.js';
import {setFoodRows, searchFoodDB, sizeOf} from '../food-db.js';
import * as D from '../coach2-data.js';

test('생고기는 덩이, 뼈 있는 닭다리는 개, 닭 포장육은 팩', () => {
  assert.equal(countUnitFor('소고기(우둔, 생것)').unit, '덩이');
  assert.equal(countUnitFor('닭다리').unit, '개');
  assert.equal(countUnitFor('닭다리살').unit, '팩');
  assert.equal(countUnitFor('닭다리 튀김'), null);
});

test('크기만 다른 메뉴는 목록에 한 줄, 크기를 쓰면 그 크기', () => {
  assert.deepEqual(sizeOf('포테이토 피자 L'), {label: 'L', base: '포테이토 피자'});
  assert.equal(sizeOf('자일리톨 껌'), null);
  const r = (name, kcal) => [name, '시험피자', '판', 0, kcal, 10, 10, 10, 'b', '', 0, null];
  setFoodRows([r('포테이토 피자 R', 1800), r('포테이토 피자 L', 2400)]);
  const one = searchFoodDB('포테이토 피자');
  assert.equal(one.length, 1);
  assert.equal(one[0].size, 'R');
  assert.deepEqual(Object.keys(one[0].sizeIds), ['R', 'L']);
  assert.equal(searchFoodDB('포테이토 피자 L')[0].size, 'L');
});

test('센터 장부면 회원에게 남은 회차를 보내지 않는다', () => {
  assert.equal(D.showLeftOf({ledger: 'center', showLeft: true}), false);
  assert.equal(D.showLeftOf({ledger: 'mine', showLeft: true}), true);
  assert.equal(D.showLeftOf({ledger: 'mine', showLeft: false}), false);
});

const base = () => ({clients: [{id: 'c1', name: 'a', passes: []}], sessions: [], schedules: [{id: 'x1', clientIds: ['c1'], startAt: '2026-11-28T23:20', durationMin: 50, placeId: 'p1', status: 'planned'}], prefs: {places: [{id: 'p1', name: 's'}]}});

test('지난번에 꺼 둔 동작은 다음 수업에도 꺼진 채로', () => {
  const r = D.finishClass(base(), {scheduleId: 'x1', clientIds: ['c1'], date: '2026-11-28', time: '23:20', placeId: 'p1', moves: [{name: 'A', on: true}, {name: 'B', on: false}]}, '2026-11-28', new Date('2026-11-29T00:30'));
  const m = D.prefillMoves(r.data, {clientIds: ['c1'], placeId: 'p1'}).moves;
  assert.deepEqual(m.map(x => [x.name, x.on]), [['A', true], ['B', false]]);
});

test('예약보다 먼저 끝내면 실제로 한 시각으로 남는다', () => {
  const r = D.finishClass(base(), {scheduleId: 'x1', clientIds: ['c1'], date: '2026-11-28', time: '23:20', placeId: 'p1'}, '2026-11-28', new Date('2026-11-28T20:00'));
  assert.equal(r.data.sessions[0].date, '2026-11-28');
  assert.equal(r.data.sessions[0].time, '19:10');
  const late = D.finishClass(base(), {scheduleId: 'x1', clientIds: ['c1'], date: '2026-11-28', time: '23:20', placeId: 'p1'}, '2026-11-28', new Date('2026-11-29T00:30'));
  assert.equal(late.data.sessions[0].time, '23:20');
});

test('늘어난 무게: 무게가 오른 종목만, 한쪽씩은 따로, 최근 순', async () => {
  const {liftTracks, workoutGrowthHTML} = await import('../workout-flow.js');
  const W = (date, name, kg, side) => ({id: date + name, date, exercises: [{name, kind: 'strength', sets: [{weight: kg, reps: 10, unit: 'kg', completed: true, ...(side ? {side} : {})}]}]});
  const db = {workouts: [W('2026-11-20', '레그 익스텐션', 25), W('2026-11-24', '레그 익스텐션', 60), W('2026-11-21', '페이스 풀', 30), W('2026-11-26', '페이스 풀', 30), W('2026-11-22', '핵 프레스', 40, 'single'), W('2026-11-28', '핵 프레스', 45, 'single')]};
  const t = liftTracks(db, '2026-11-28');
  assert.deepEqual(t.map(x => x.name), ['핵 프레스 (한쪽씩)', '레그 익스텐션']);
  assert.match(workoutGrowthHTML(db, {end: '2026-11-28'}), /늘어난 무게[\s\S]*25 → <b>60kg<\/b>/);
});

test('리캡 버튼: 달은 한 달 동안 차오르고 제목은 N월 리캡', async () => {
  const {moonPath, recapFoldHTML} = await import('../monthly-recap.js');
  assert.match(moonPath(.2), / 0 0 0 32 10Z$/);
  assert.match(moonPath(.9), / 0 0 1 32 10Z$/);
  const h = recapFoldHTML({month: 11, todayDay: 28, endDay: 30, done: false, halos: 8, star: null}, false);
  assert.match(h, /<b>11월 리캡<\/b>[\s\S]*헤일로 8개[\s\S]*열어 보기/);
});

test('외식 한 끼: 1회로 담기고, 최근·추천 음식에는 안 뜬다', async () => {
  const {newReg, setUnit, toOuting} = await import('../food-register.js');
  const {recentFoods} = await import('../nutrition.js');
  const reg = setUnit(newReg('샤브올데이'), '외식');
  assert.match(toOuting({...reg, vals: {}}).error, /칼로리나 탄단지/);
  reg.vals = {calories: 1200, carbs: 110, protein: 70, fat: 45};
  const {row} = toOuting(reg);
  assert.deepEqual([row.servingQty, row.servingUnit, row.source, row.calories], [1, '회', '외식', 1200]);
  const meals = [{...row, date: '2026-11-22'}, {name: '바나나', servingQty: 1, servingUnit: '개', calories: 90, date: '2026-11-21'}];
  assert.deepEqual(recentFoods(meals).map(x => x.name), ['바나나']);
});

test('목초우 소갈비탕: 1팩 1kg으로 고르고 g로도', async () => {
  const {countUnitFor} = await import('../portion-dict.js');
  assert.deepEqual(countUnitFor('목초우 소갈비탕'), {unit: '팩', grams: 1000, count: true, kind: '목초우갈비탕'});
  assert.deepEqual(countUnitFor('원데이뉴트리션 마이백 웨이 프로틴'), {unit: '스쿱', grams: 30, count: true, kind: '마이백웨이', steps: [0.5, 1, 1.5, 2]});
  assert.equal(countUnitFor('갈비탕'), null);
});

test('5.11.0 식단 점수 2판: 탄지 합계·의도적 커팅·어제 만회·바닥선', async () => {
  const {dietScore} = await import('../diet-trends.js');
  const b = {v: 2, calorieGoal: 2000, carbsGoal: 220, proteinGoal: 150, fatGoal: 60, gain: false, bmr: 1300};
  const day = (c, p, f) => ({carbs: c, protein: p, fat: f, calories: c*4 + p*4 + f*9});
  assert.equal(dietScore(day(150, 150, 90), b).total, 100, '지방 넘친 만큼 탄수 줄이면 만점');
  assert.ok(dietScore(day(220, 150, 90), b).total < 95, '탄수 안 줄이면 깎임');
  assert.equal(dietScore(day(110, 136, 40), b).parts.calories, 40, '단백질 90% 채운 커팅(1,300kcal대)은 칼로리 만점');
  assert.ok(dietScore(day(110, 100, 40), b).parts.calories < 40, '단백질 못 채우면 커팅 인정 안 함');
  assert.equal(dietScore(day(150, 135, 40), b).parts.protein, 25, '단백질 90%면 만점');
  const low = day(150, 100, 40);
  assert.ok(dietScore(low, b, {yCal: 2600}).parts.calories > dietScore(low, b).parts.calories, '어제 넘쳤으면 오늘 덜 먹은 것 인정');
  assert.ok(dietScore(day(400, 150, 10), b).parts.mix < 35, '지방 너무 적으면 깎임');
  assert.ok(dietScore(day(80, 150, 100), b, {workout: true}).parts.mix < dietScore(day(80, 150, 100), b).parts.mix, '운동한 날 탄수 너무 적으면 깎임');
});

test('5.11.0 지난 날 점수 고정: 날이 지나면 그날 목표·방식으로 굳고, 고치면 그 기준으로 다시', async () => {
  const {lockPastScores} = await import('../score-lock.js');
  const {dayScore} = await import('../diet-trends.js');
  const meal = (date, kcal) => ({id: date + kcal, date, name: 'x', calories: kcal, carbs: kcal/8, protein: kcal/16, fat: kcal/36});
  const old = {settings: {calorieGoal: 2000, carbsGoal: 250, proteinGoal: 125, fatGoal: 55}, meals: [meal('2026-11-28', 2000), meal('2026-11-30', 2000)], body: []};
  // 12월 1일에 목표를 1,500으로 바꿔 저장 → 지난 날은 바뀌기 전 목표로 굳는다
  const next = lockPastScores({...old, settings: {...old.settings, calorieGoal: 1500}}, old, '2026-12-01');
  assert.deepEqual([next.settings.scoreLocks['2026-11-28'].v, next.settings.scoreLocks['2026-11-30'].v, next.settings.scoreLocks['2026-11-30'].calorieGoal], [1, 2, 2000]);
  assert.equal(dayScore(next, '2026-11-30').total, 100);
  const edited = {...next, meals: [...next.meals, meal('2026-11-30', 800)]};
  assert.ok(dayScore(edited, '2026-11-30').total < 100, '고치면 그날 기준으로 다시 계산');
  assert.equal(lockPastScores(edited, edited, '2026-12-01'), edited, '이미 굳은 날은 그대로');
});

test('5.11.2 휴식일 회복: 부위별 회복 시간·지난 시간·양으로 진하게/옅게', async () => {
  const {recoveryLeft} = await import('../timeline-view.js');
  const ex = (p, n, s = []) => ({name: 'x', kind: 'strength', primaryMuscleIds: p, secondaryMuscleIds: s, sets: Array.from({length: n}, () => ({weight: 40, reps: 10, completed: true}))});
  const W = (date, exs) => ({id: date + Math.random(), date, exercises: exs, loggedAt: new Date(`${date}T19:00:00`).toISOString()});
  const now = new Date('2026-11-29T14:00:00');
  const lv = ws => { const r = recoveryLeft({workouts: ws}, '2026-11-29', now); return m => (r[m] || 0) >= 0.5 ? 'strong' : (r[m] || 0) >= 0.12 ? 'light' : 'none'; };
  const a = lv([W('2026-11-26', [ex(['chest'], 15)]), W('2026-11-27', [ex(['back'], 15)]), W('2026-11-28', [ex(['quads'], 10), ex(['shoulders'], 13)])]);
  assert.deepEqual(['quads', 'shoulders', 'back', 'chest'].map(a), ['strong', 'strong', 'strong', 'light']);// 5.17.0 새 계산: 15세트씩 한 등은 이틀 뒤에도 회복 중, 가슴은 사흘 뒤 거의 회복
  assert.equal(lv([W('2026-11-28', [ex(['quads'], 2)])])('quads'), 'light', '어제 2세트만이면 옅게');
  assert.equal(lv([W('2026-11-27', [ex(['biceps'], 4)])])('biceps'), 'none', '팔 4세트는 이틀이면 회복');
  assert.equal(lv([W('2026-11-25', [ex(['quads'], 12)])])('quads'), 'none', '나흘 전 하체는 회복');
});

test('6.10.12 의도적 휴식은 며칠이든 기록, 헤일로는 3일째까지, 장기 휴식은 헤일로·연속에서 운동을 뺀다', async () => {
  const R = await import('../rest-rules.js'), {dayRecords} = await import('../halo.js'), {haloDays} = await import('../maintenance.js');
  const rest = d => ({id: 'r' + d, date: d, rest: true, exercises: []}), days = ['26', '27', '28', '29', '30'].map(d => `2026-11-${d}`);
  const db = {workouts: days.slice(0, 3).map(rest), settings: {}};
  assert.equal(R.restNotice(db, '2026-11-25').includes('4일'), true, '앞에 붙여도 안내');
  assert.match(R.restNotice(db, '2026-11-29'), /4일 이어져요/);
  assert.equal(R.restNotice(db, '2026-11-30'), '', '하루 띄우면 안내 없음');
  assert.equal(R.restNotice({workouts: [rest('2026-11-26'), rest('2026-11-28')]}, '2026-11-27'), '', '사이에 끼워 3일은 안내 없음');
  const five = {workouts: days.map(rest), meals: days.map(date => ({date})), body: days.map(date => ({date}))};
  assert.deepEqual(days.map(d => dayRecords(five, d).some(r => r.kind === 'workout')), [true, true, true, false, false], '4일째부터 헤일로 운동 칸은 비어 있음');
  assert.equal(haloDays(five, days[0], days[4]), 3);
  const moved = {workouts: [...days.map(rest), {id: 'w', date: days[2], exercises: [{}]}]};
  assert.equal(R.restCounts(moved, days[3]), true, '중간에 운동했으면 다시 첫날부터');
  assert.equal(R.keepAllowedRests({workouts: []}, ['01', '02', '03', '04'].map(d => rest(`2026-12-${d}`))).length, 4, '되짚기도 모두 기록');
  const lr = R.startLongRest(db, {from: '2026-11-29', reason: '부상'}, 'x');
  assert.deepEqual(R.tracksOn(lr, '2026-12-05', ['body', 'meal', 'workout']), ['body', 'meal'], '끝 날짜 없으면 계속');
  const ended = R.endLongRest(lr, '2026-12-06');
  assert.equal(ended.settings.longRests[0].to, '2026-12-05');
  assert.deepEqual(R.tracksOn(ended, '2026-12-06', ['workout']), ['workout']);
  assert.equal(R.endLongRest(lr, '2026-11-29').settings.longRests.length, 0, '시작한 날 끝내면 지움');
});

test('5.12.0 메이트 대시보드: 30일 요약·식단 5단계 색·운동 칸(지난 날 기록 없음은 가장 낮은 색)', async () => {
  const {workSummary, mealSummary, bodySummary} = await import('../mate-share.js');
  const {scoreTone, workTone, mateDashHTML} = await import('../mate-dash.js');
  const db = {settings: {calorieGoal: 2000, carbsGoal: 250, proteinGoal: 125, fatGoal: 55, longRests: [{id: 'a', from: '2026-11-20', to: '2026-11-21', reason: '부상'}]},
    body: [{date: '2026-11-29', weight: 80}], meals: [{date: '2026-11-29', name: 'x', calories: 2000, carbs: 250, protein: 125, fat: 55}],
    workouts: [{date: '2026-11-28', exercises: [{name: '벤치', kind: 'strength', primaryMuscleIds: ['chest'], sets: [{weight: 40, reps: 10}]}]}, {date: '2026-11-27', rest: true, exercises: []}], dayStates: {'2026-11-29': 'complete'} /* 5.13.12 점수는 끝난 날만 — 지금 시각과 상관없게 */};
  const w = workSummary(db, '2026-11-29');
  assert.deepEqual([w.d30[29], w.d30[28], w.d30[27], w.d30[20], w.d30[26]], ['', 'w', 'r', 'l', '']);
  assert.equal(mealSummary(db, '2026-11-29').d30[29], 100);
  assert.equal(bodySummary(db, '2026-11-29').w30[29], 80);
  assert.deepEqual([100, 99, 95, 80, 60, 30, 10, null].map(scoreTone), ['s-p-art', 's-p-ast', 's-p-leg', 's-p-epi', 's-p-rar', 's-p-unc', 's-p-com', '']);
  assert.deepEqual([workTone('', false), workTone('', true), workTone('r'), workTone('l')], ['', '', 'rs', 'lr']);
  const h = mateDashHTML([{uid: 'u', name: '김문현', color: '#fff', share: {body: {locked: true}, meal: mealSummary(db, '2026-11-29'), work: w}}], {today: '2026-11-29'});
  assert.match(h, /체중 비공개/); assert.match(h, /김문현/);
});

test('5.12.3 한 끼에 예정·먹은 것이 섞이면 예정인 음식 표시와 먹었어요가 보인다', async () => {
  const {mealGroups, renderHomeTimeline} = await import('../timeline-view.js');
  const m = (name, planned) => ({id: name, date: '2026-11-29', name, mealGroupId: 'g1', servingQty: 1, servingUnit: '회', calories: 100, carbs: 10, protein: 5, fat: 3, loggedAt: '2026-11-29T10:37:00.000Z', ...(planned ? {planned: true} : {})});
  const g = mealGroups([m('밥', false), m('곰탕', true)])[0];
  assert.deepEqual([g.planned, g.part], [false, true]);
  const h = renderHomeTimeline({meals: [m('밥', false), m('곰탕', true)], body: [], workouts: [], settings: {}}, '2026-11-29');
  assert.match(h, /class="pl"[\s\S]*곰탕[\s\S]*예정/);
  assert.match(h, /data-plan-confirm="meal:g1"/);
});

test('5.12.4 메이트 식단 막대: 먹은 양 진하게 + 오늘 예정 양 흐리게', async () => {
  const {mealSummary} = await import('../mate-share.js');
  const {mateDashHTML} = await import('../mate-dash.js');
  const db = {settings: {calorieGoal: 2000, carbsGoal: 200, proteinGoal: 100, fatGoal: 50}, meals: [{date: '2026-11-29', name: 'a', calories: 1000, carbs: 100, protein: 50, fat: 25}, {date: '2026-11-29', name: 'b', planned: true, calories: 500, carbs: 50, protein: 25, fat: 10}]};
  const m = mealSummary(db, '2026-11-29');
  assert.deepEqual([m.kcal, m.plan.kcal], [1000, 500]);
  const h = mateDashHTML([{uid: 'u', name: 'a', color: '#fff', share: {meal: m, body: {empty: true}, work: {empty: true}}}], {today: '2026-11-29'});
  assert.match(h, /class="pl" style="left:50%;width:25%/);
});

test('5.12.5 체중 그래프: 변화(기본)·체중 전환, kg 눈금과 날짜', async () => {
  const {mateDashHTML} = await import('../mate-dash.js');
  const w30 = Array.from({length: 30}, (_, i) => 80 - i * 0.05);
  const m = [{uid: 'a', name: '가', color: '#fff', share: {body: {kg: 78.6, w30}, meal: {empty: true}, work: {empty: true}}}];
  const c = mateDashHTML(m, {today: '2026-11-29'}), a = mateDashHTML(m, {today: '2026-11-29', wmode: 'abs'});
  assert.match(c, /aria-label="7일 체중 변화"/); assert.match(c, />−1\.0</); /* 5.13.53 몸 수치 소수 한 자리 */ assert.match(c, /aria-pressed="true" data-mate-wmode="change"/);
  assert.match(a, /aria-label="7일 체중"/); assert.match(a, />80\.0</); assert.match(a, /aria-pressed="true" data-mate-wmode="abs"/);
  assert.match(mateDashHTML(m, {today: '2026-11-29', n: 30}), />11\/29</);
});

test('5.13.0 운동 미리 입력: 순서대로 돌고, 쉬거나 안 하면 밀리고, 다른 부위를 하면 한 것을 따라간다', async () => {
  const R = await import('../workout-rotation.js');
  const S = (id, parts) => ({id, parts, items: []}), REST = {id: 'r', rest: true};
  const rot = {on: true, mode: 'order', slots: [S('a', ['가슴', '삼두']), S('b', ['등', '이두']), REST, S('c', ['하체'])], fixed: {}, off: [6], restMust: true, maxRun: 0, addons: [{id: 'x', title: '유산소', perWeek: 2}], start: '2026-11-23', startIdx: 0};
  const W = (date, parts) => ({id: date, date, targets: ['웨이트', ...parts.map(p => `웨이트:${p}`)], exercises: []});
  const db = w => ({settings: {schedule: {rot}}, workouts: w});
  // 월(23) 가슴 함, 화(24) 아무것도 안 함 → 수(25)는 등·이두 차례
  let f = R.forecast(db([W('2026-11-23', ['가슴', '삼두'])]), '2026-11-25', 7);
  assert.equal(R.slotTitle(f['2026-11-25'].slot), '등·이두');
  assert.equal(R.slotTitle(f['2026-11-26'].slot), '휴식');
  assert.equal(f['2026-11-28'].off, true, '토요일은 불가');
  // 차례가 가슴인데 등을 했으면: 등은 한 것, 내일은 가슴
  f = R.forecast(db([W('2026-11-23', ['등'])]), '2026-11-24', 3);
  assert.equal(R.slotTitle(f['2026-11-24'].slot), '가슴·삼두');
  assert.equal(R.slotTitle(f['2026-11-25'].slot), '휴식');
  // 예전 얹기(주 2회)는 유산소 종류로 읽어 한 주에 2번
  assert.equal(Object.keys(R.actPlan(db([]), '2026-11-30', 7)).length, 2);
  // 요일 고정
  const fx = {...rot, mode: 'weekday', fixed: {1: 'a', 3: 'c', 5: 'rest'}};
  const g = R.forecast({settings: {schedule: {rot: fx}}, workouts: []}, '2026-11-30', 7);
  assert.deepEqual([R.slotTitle(g['2026-11-30'].slot), g['2026-12-01'].none, R.slotTitle(g['2026-12-02'].slot), g['2026-12-04'].rest], ['가슴·삼두', true, '하체', true]);
});

test('5.13.2 이번 차례 건너뛰기, 순서대로에서도 휴식 요일 고정', async () => {
  const R = await import('../workout-rotation.js');
  const S = (id, parts) => ({id, parts, items: []});
  const base = {on: true, mode: 'order', slots: [S('a', ['가슴', '삼두']), S('b', ['등', '이두']), S('c', ['하체']), S('d', ['어깨', '가슴', '삼두'])], fixed: {0: 'rest', 3: 'rest'}, off: [], restMust: true, maxRun: 0, addons: [], start: '2026-11-30', startIdx: 2};
  const T = f => Object.keys(f).sort().map(d => f[d].rest ? '휴식' : R.slotTitle(f[d].slot));
  // 11/30(월) 하체 함 → 12/1(화) 어깨·가슴·삼두 차례, 수요일은 고정 휴식. 화요일 차례를 건너뛰면 그날은 가슴·삼두
  const db = rot => ({settings: {schedule: {rot}}, workouts: [{id: 'w', date: '2026-11-30', targets: ['웨이트', '웨이트:하체'], exercises: []}]});
  assert.deepEqual(T(R.forecast(db(base), '2026-12-01', 3)), ['어깨·가슴·삼두', '휴식', '등·이두']);// 5.18.10 대표님: 휴식 하루 사이로 가슴을 또 하지 않게(가슴·삼두는 그다음)
  assert.deepEqual(T(R.forecast(db({...base, skips: ['2026-12-01']}), '2026-12-01', 3)), ['가슴·삼두', '휴식', '등·이두']);
});

test('5.13.2 같은 날 두 번 건너뛰면 두 차례 넘어감', async () => {
  const R = await import('../workout-rotation.js');
  const S = (id, parts) => ({id, parts, items: []});
  const rot = {on: true, mode: 'order', slots: [S('a', ['가슴']), S('b', ['등']), S('c', ['하체'])], fixed: {}, off: [], start: '2026-11-30', startIdx: 0, skips: ['2026-11-30', '2026-11-30']};
  const f = R.forecast({settings: {schedule: {rot}}, workouts: []}, '2026-11-30', 1);
  assert.equal(R.slotTitle(f['2026-11-30'].slot), '하체');
});

test('5.13.3 메이트 화면을 다시 그릴 때마다 사진을 다시 채움', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const mu = readFileSync(new URL('../mate-ui.js', import.meta.url), 'utf8');
  assert.match(app, /function render\(\)\{[^\n]*if\(\$s\.page==='mate'\|\|[^\n]*\)fillPhotos\(\)\}/);
  assert.match(mu, /export function fillPhotos\(\)/);
});

test('5.13.3 방식 하나: 순서대로 돌면서 요일마다 휴식·불가·묶음 고정', async () => {
  const R = await import('../workout-rotation.js'), P = await import('../plan-sheet.js');
  const S = (id, parts) => ({id, parts, items: []});
  const slots = [S('a', ['가슴', '삼두']), S('b', ['등', '이두']), S('c', ['하체'])];
  // 월(30)부터, 수=휴식, 금=하체 고정, 토=불가, 일=휴식 → 하체는 순서에서 빠지고 금요일에만
  const rot = {on: true, mode: 'mix', slots, fixed: {3: 'rest', 5: 'c', 0: 'rest'}, off: [6], restMust: true, maxRun: 0, addons: [], start: '2026-11-30', startIdx: 0};
  const f = R.forecast({settings: {schedule: {rot}}, workouts: []}, '2026-11-30', 7);
  assert.deepEqual(Object.keys(f).sort().map(d => f[d].off ? '불가' : R.slotTitle(f[d].slot)), ['가슴·삼두', '등·이두', '휴식', '가슴·삼두', '하체', '불가', '휴식']);
  assert.equal(R.defaultRot('2026-11-30').mode, 'mix');
  const st = {...rot, split: '3', open: '', nextId: 'a'};
  assert.deepEqual(P.dayOptions(st), ['', 'rest', 'off', 'a', 'b', 'c']);
  const h = P.planSheetHTML(st);
  assert.doesNotMatch(h, /data-rot-mode/);
  assert.match(h, /data-rot-splitopen/);
  assert.match(h, /data-rot-day="5" aria-expanded="false"><b>금<\/b>하체/);
});

test('5.13.4 오늘 의도적 휴식이면 차례는 내일로, 변형 분할·이어 붙이기', async () => {
  const R = await import('../workout-rotation.js'), P = await import('../plan-sheet.js');
  const S = (id, parts) => ({id, parts, items: []});
  const rot = {on: true, mode: 'mix', slots: [S('a', ['가슴', '삼두']), S('b', ['등', '이두']), S('c', ['하체'])], fixed: {}, off: [], restMust: true, maxRun: 0, addons: [], start: '2026-11-29', startIdx: 0};
  const rest = {id: 'r1', date: '2026-11-29', rest: true, exercises: [], targets: []};
  const f = R.forecast({settings: {schedule: {rot}}, workouts: [rest]}, '2026-11-29', 2);
  assert.equal(f['2026-11-29'], undefined);
  assert.equal(R.slotTitle(f['2026-11-30'].slot), '가슴·삼두');
  const g = R.forecast({settings: {schedule: {rot}}, workouts: []}, '2026-11-29', 2);
  assert.equal(R.slotTitle(g['2026-11-29'].slot), '가슴·삼두');
  assert.deepEqual(R.slotsOf('3x2r').map(R.slotTitle), ['가슴·삼두', '등·이두', '하체', '휴식', '어깨·가슴·삼두', '등·이두', '하체·어깨', '휴식']);
  assert.match(P.planSheetHTML({...rot, split: '3', splitOpen: true, open: '', nextId: 'a'}), /data-rot-dup/);
});

test('5.13.4 그날만 바꾸기: 휴식이면 뒤가 밀리고, 다른 묶음이면 당겨 옴, 날짜 창', async () => {
  const R = await import('../workout-rotation.js'), SP = await import('../schedule-plan.js');
  const S = (id, parts) => ({id, parts, items: []});
  const base = {on: true, mode: 'mix', slots: [S('a', ['가슴', '삼두']), S('b', ['등', '이두']), S('c', ['하체'])], fixed: {}, off: [], restMust: true, maxRun: 0, addons: [], start: '2026-11-30', startIdx: 0};
  const T = days => { const f = R.forecast({settings: {schedule: {rot: {...base, days}}}, workouts: []}, '2026-11-30', 4); return Object.keys(f).sort().map(d => f[d].off ? '못 가요' : R.slotTitle(f[d].slot)); };
  assert.deepEqual(T({}), ['가슴·삼두', '등·이두', '하체', '가슴·삼두']);
  assert.deepEqual(T({'2026-11-30': 'rest'}), ['휴식', '가슴·삼두', '등·이두', '하체']);
  assert.deepEqual(T({'2026-12-01': 'off'}), ['가슴·삼두', '못 가요', '등·이두', '하체']);
  assert.deepEqual(T({'2026-11-30': 'c'}), ['하체', '가슴·삼두', '등·이두', '하체']);// 5.18.10 회복 연계: 이틀 전 가슴(80%)보다 사흘 전 하체(다 풀림)가 먼저
  const h = SP.daySheetHTML({settings: {schedule: {rot: {...base, days: {'2026-12-01': 'rest'}}}}, workouts: [], meals: [], body: []}, '2026-12-01', '2026-11-30');
  assert.match(h, /class="pk-p r nx on" aria-pressed="true" data-dayplan="2026-12-01\|rest"/);
  assert.match(h, /data-dayplan="2026-12-01\|">원래대로/);
  assert.match(h, /data-dayplan-meal="2026-12-01"/);
});

test('5.13.5 AI 인사이트 근거: 어제 한 하체는 회복 중, 최근 운동 순서와 목표 체중', async () => {
  const C = await import('../coach-ui.js');
  const sets = n => Array.from({length: n}, () => ({weight: 60, reps: 10, completed: true}));
  const db = {settings: {goals: {weight: 80}}, meals: [], body: [], workouts: [
    {id: '1', date: '2026-11-26', title: '가슴·어깨·삼두', exercises: [{name: '벤치', part: '가슴', sets: sets(12)}, {name: '숄더', part: '어깨', sets: sets(12)}]},
    {id: '2', date: '2026-11-27', title: '등·이두', exercises: [{name: '랫풀', part: '등', sets: sets(12)}, {name: '레이즈', part: '어깨', sets: sets(9)}]},
    {id: '3', date: '2026-11-28', title: '하체·어깨', exercises: [{name: '스쿼트', part: '하체', sets: sets(5)}, {name: '프레스', part: '어깨', sets: sets(12)}]},
    {id: '4', date: '2026-11-29', rest: true, exercises: []}]};
  const t = C.coachFactsText(db, '2026-11-29');
  assert.match(t, /아직 회복 중인 부위: [^\n]*하체/);
  assert.match(t, /최근 운동\(오래된 → 최근\): 11\/26 가슴·어깨·삼두 \/ 11\/27 등·이두 \/ 11\/28 하체·어깨 \/ 11\/29 휴식/);
});

test('5.13.5 한 주 최대 휴식: 고정 휴식으로 다 차면 순서의 휴식 차례는 건너뜀', async () => {
  const R = await import('../workout-rotation.js');
  const S = (id, parts) => ({id, parts, items: []}), REST = {id: 'r', rest: true};
  const base = {on: true, mode: 'mix', slots: [S('a', ['가슴']), S('b', ['등']), REST, S('c', ['하체'])], fixed: {3: 'rest', 0: 'rest'}, off: [6], restMust: true, maxRun: 0, addons: [], start: '2026-11-30', startIdx: 0};
  const T = rot => { const f = R.forecast({settings: {schedule: {rot}}, workouts: []}, '2026-11-30', 7); return Object.keys(f).sort().map(d => f[d].off ? '불가' : R.slotTitle(f[d].slot)); };
  assert.deepEqual(T(base), ['가슴', '등', '휴식', '하체', '가슴', '불가', '휴식']); // 5.13.68: 고정 휴식 다음 날 순서의 휴식은 넘김(휴식 이틀 연속 방지)
  assert.deepEqual(T({...base, maxRest: 2}), ['가슴', '등', '휴식', '하체', '가슴', '불가', '휴식']);
});

test('5.13.5 인사이트 계산: 몸 구성·부위 균형·종목 성장·식단·다음 운동', async () => {
  const I = await import('../insight-engine.js');
  const st = (w, r, n = 4) => Array.from({length: n}, () => ({weight: w, reps: r, completed: true, unit: 'kg'}));
  const ex = (name, part, w, r, n) => ({name, exerciseId: name, part, kind: 'strength', sets: st(w, r, n)});
  const ib = (date, weight, sm, fat) => ({date, measure: 'inbody', weight, skeletalMuscle: sm, bodyFatMass: fat});
  const meals = []; for(let i = 20; i <= 28; i++) meals.push({date: `2026-11-${i}`, name: '킹닭 닭다리살', calories: 1200, carbs: 60, protein: 90, fat: 50}, {date: `2026-11-${i}`, name: '밥', calories: 1100, carbs: 200, protein: 90, fat: 30});
  const db = {settings: {calorieGoal: 2300, proteinGoal: 167, carbsGoal: 264, fatGoal: 64}, meals,
    body: [ib('2026-07-13', 87.5, 39.4, 17.6), ib('2026-09-26', 85.1, 39.4, 15.4), ib('2026-11-27', 83.9, 39.3, 14.7)],
    workouts: [
      {id: 'a', date: '2026-11-22', title: '가슴', exercises: [ex('와이드 체스트 프레스', '가슴', 40, 8), ex('사이드 레터럴 레이즈 머신', '어깨', 35, 10)]},
      {id: 'b', date: '2026-11-23', title: '등', exercises: [ex('시티드 케이블 로우', '등', 55, 10, 8)]},
      {id: 'c', date: '2026-11-24', title: '하체', exercises: [ex('핵 프레스', '하체', 55, 15, 10)]},
      {id: 'd', date: '2026-11-26', title: '가슴', exercises: [ex('와이드 체스트 프레스', '가슴', 30, 12), ex('사이드 레터럴 레이즈 머신', '어깨', 50, 12)]},
      {id: 'e', date: '2026-11-28', title: '하체', exercises: [ex('핵 프레스', '하체', 45, 10, 8)]}]};
  const L = I.insights(db, '2026-11-29'), by = Object.fromEntries(L.map(x => [x.k, x]));
  assert.match(by.body.title, /7월부터 뺀 3\.6kg 중 <b class="ins-n">2\.9kg이 지방<\/b>, 근육은 지켰어요/);
  assert.match(by.bal.title, /하체·등은 넉넉, <b class="ins-w">(가슴이|어깨가) 3분의 1/);
  assert.equal(by.grow, undefined, '5.13.38: 두 번만 한 종목은 성장 판단 안 함');
  assert.match(by.diet.title, /^지방이 목표보다 하루 16g 많아요 — 가장 큰 몫은 킹닭 닭다리살·밥/);
  assert.equal(L[0].k, 'next');
  assert.doesNotMatch(L[0].title, /^하체/);
});

test('5.13.6 종목 성장: 두 배 넘게 오른 건 빼고 본다', async () => {
  const I = await import('../insight-engine.js');
  const ex = (name, w) => ({name, exerciseId: name, part: '어깨', kind: 'strength', sets: [{weight: w, reps: 10, completed: true}]});
  const db = {workouts: [{id: 1, date: '2026-11-20', exercises: [ex('케이블 푸시다운', 15), ex('사이드 레터럴 레이즈 머신', 35)]}, {id: 3, date: '2026-11-24', exercises: [ex('케이블 푸시다운', 30), ex('사이드 레터럴 레이즈 머신', 42)]}, {id: 2, date: '2026-11-27', exercises: [ex('케이블 푸시다운', 50), ex('사이드 레터럴 레이즈 머신', 50)]}]};
  assert.match(I.exGrowth(db, '2026-11-29').title, /^사이드 레터럴 힘 \+/, '5.13.38: 세 번 한 종목의 추정 최대 추세, 두 배 넘게 오른 건 빼고');
});

test('5.13.6 유산소·필라테스 차례, 요일은 눌러서 고르기', async () => {
  const R = await import('../workout-rotation.js'), P = await import('../plan-sheet.js');
  const S = (id, parts) => ({id, parts, items: []});
  const rot = {on: true, mode: 'mix', slots: [S('a', ['가슴']), S('b', ['유산소']), S('c', ['필라테스'])], fixed: {}, off: [], restMust: true, maxRun: 0, addons: [], start: '2026-11-30', startIdx: 0};
  const run = {id: 'w', date: '2026-11-30', exercises: [{name: '러닝머신', kind: 'cardio', sets: []}], targets: []};
  const f = R.forecast({settings: {schedule: {rot}}, workouts: [run]}, '2026-11-30', 2);
  assert.deepEqual(Object.keys(f).sort().map(d => R.slotTitle(f[d].slot)), ['가슴', '필라테스']);
  assert.ok(R.PARTS.includes('유산소') && R.PARTS.includes('필라테스'));
  const h = P.planSheetHTML({...rot, split: 'custom', open: '', nextId: 'a', dayPick: 3});
  assert.match(h, /data-rot-dayset="3:"[^>]*>순서대로/);
  assert.match(h, /data-rot-dayset="3:b">유산소/);
  assert.match(h, /data-rot-dayset="3:off">못 가요/);
});

test('5.13.7 계획에 없던 유산소·복근 홈트는 웨이트 순서를 안 건드림, 운동 종류 따로', async () => {
  const R = await import('../workout-rotation.js'), SP = await import('../schedule-plan.js');
  const S = (id, parts) => ({id, parts, items: []}), REST = {id: 'r', rest: true};
  const rot = {on: true, mode: 'mix', slots: [S('a', ['가슴']), REST, S('b', ['하체', '복근'])], fixed: {}, off: [], restMust: true, maxRun: 0, start: '2026-11-23', startIdx: 0};
  const W = (date, ex) => ({id: date, date, exercises: ex, targets: []});
  const chest = {name: '벤치', part: '가슴', kind: 'strength', sets: [{weight: 60, reps: 10, completed: true}]};
  const abs = {name: '크런치', part: '복근', kind: 'strength', sets: [{weight: 0, reps: 20, completed: true}]};
  const run = {name: '러닝머신', kind: 'cardio', sets: []};
  // 월 가슴, 화 러닝만(웨이트는 쉰 날 → 순서의 휴식 씀), 수 복근만 → 목은 하체·복근
  const f = R.forecast({settings: {schedule: {rot}}, workouts: [W('2026-11-23', [chest]), W('2026-11-24', [run]), W('2026-11-25', [abs])]}, '2026-11-26', 1);
  assert.equal(R.slotTitle(f['2026-11-26'].slot), '하체·복근');
  // 종류 따로: 웨이트가 쉬는 날이라도 유산소가 있으면 휴식이 아니다
  const acts = [{id: 'x', kind: '유산소', title: '유산소', mode: 'days', days: [3], min: 30}];
  const db = {settings: {schedule: {rot: {...rot, start: '2026-11-30', fixed: {3: 'rest'}}, acts}}, workouts: [], meals: []};
  const ap = R.actPlan(db, '2026-11-30', 7);
  assert.deepEqual(Object.keys(ap), ['2026-12-02']);
});

test('5.13.8 메이트 방: 사진이 늦게 떠도 맨 아래로(직접 움직이면 멈춤)', () => {
  const mu = readFileSync(new URL('../mate-ui.js', import.meta.url), 'utf8');
  assert.match(mu, /img\.addEventListener\('load', \(\) => \{ saveDim\(img\.dataset\.mateKey, img\.naturalWidth, img\.naturalHeight\); if\(Date\.now\(\) < stickTill\) \(stickGo \|\| feedEnd\)\(\); \}/); assert.match(mu, /new ResizeObserver/); assert.match(mu, /stickTill = Date\.now\(\) \+ 30000/); /* 5.18.31 방을 열면 '여기까지 봤어요'가 아니라 항상 가장 최근에서 */ assert.match(mu, /s\.loading = ''; \$f\.render\(\); scrollFeedEnd\(\);/); assert.doesNotMatch(mu, /scrollFeedSeen/); /* 5.18.32 사진이 뜨기 전에도 자리를 잡아 늦게 떠도 안 밀림 */ assert.match(readFileSync(new URL('../aurora-theme.css', import.meta.url), 'utf8'), /\.mate-pic \.mate-photo:not\(\.fail\) img:not\(\.on\)\{width:min\(210px,58vw\)!important;height:280px!important/);
  assert.match(mu, /addEventListener\?\.\('touchmove', \(\) => \{ stickTill = 0; \}/);
});

test('5.13.8 메이트 자동 삭제 없앰, 계정 삭제 때 메이트 사진·글 지움, 약관 문구', () => {
  const mc = readFileSync(new URL('../mate-cloud.js', import.meta.url), 'utf8'), cs = readFileSync(new URL('../cloud-sync.js', import.meta.url), 'utf8');
  assert.match(mc, /export async function sweepExpired\(roomId\)\{\n  return 0;/);
  assert.match(mc, /export async function deleteMyMatePosts\(\)/);
  assert.match(cs, /m\.leaveAllMate\(\)/); // 5.13.59 F-01: 글·사진에 더해 방 요약·멤버 자리·내 방까지
  assert.match(mc, /export async function leaveAllMate\(\)/);
  for(const f of ['../privacy.html', '../terms.html', '../help.js', '../landing.js', '../story.html']) assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), 'utf8'), /90일 뒤 (지워|사라)|90일 보관/);
});

test('5.13.11 메이트 운동 요약: 목록 안 목록 없음(서버 저장 실패 방지), 유산소만 한 날도 한 날', async () => {
  const S = await import('../mate-share.js');
  const db = {settings: {}, meals: [], body: [], workouts: [
    {id: 'a', date: '2026-11-27', title: '유산소', exercises: [{name: '러닝머신', kind: 'cardio', durationMin: 30, sets: []}]},
    {id: 'b', date: '2026-11-28', title: '가슴', exercises: [{name: '벤치', part: '가슴', kind: 'strength', primaryMuscleIds: ['chest'], sets: [{weight: 60, reps: 10, completed: true}]}]}]};
  const w = S.sharesFor(db, '2026-11-28', {work: true}).work;
  const nested = v => Array.isArray(v) ? v.some(x => Array.isArray(x) || nested(x)) : v && typeof v === 'object' ? Object.values(v).some(nested) : false;
  assert.equal(nested(w), false);
  assert.equal(w.days.find(d => d.date === '2026-11-27').rest, false);
  assert.equal(w.d30.at(-2), 'w');
});

test('5.13.12 생활 패턴·리셋 시각, 식단 하루 상태(진행 중·확인 필요·단식·일부만)', async () => {
  const P = await import('../prefs.js'), T = await import('../diet-trends.js'), M = await import('../mate-dash.js');
  assert.equal(P.resetHour({life: 'regular', wake: 7, sleepAt: 0}), 4);
  assert.equal(P.resetHour({life: 'regular', wake: 6, sleepAt: 22}), 2);
  assert.equal(P.resetHour({life: 'irregular'}), 4);
  // 규칙적이 아니면 시각 질문을 건너뜀
  const st = {step: P.QUESTIONS.findIndex(q => q.key === 'life'), answers: {tracks: ['meal'], life: 'irregular'}};
  P.onboardingMove(st, 1); assert.ok(st.step >= P.QUESTIONS.length || !['wake', 'sleepAt'].includes(P.QUESTIONS[st.step]?.key));
  const meal = (date, kcal) => ({id: date + kcal, date, name: 'x', calories: kcal, carbs: kcal / 8, protein: kcal / 16, fat: kcal / 36});
  const db = s => ({settings: {calorieGoal: 2000, proteinGoal: 120, carbsGoal: 250, fatGoal: 60, preferences: {life: 'regular', wake: 7, sleepAt: 0}}, meals: [meal('2026-11-29', 500)], workouts: [], body: [], dayStates: s || {}});
  assert.equal(T.dayStatus(db(), '2026-11-29', new Date('2026-11-29T21:00:00')).k, 'open');
  assert.equal(T.dayStatus(db(), '2026-11-29', new Date('2026-11-30T03:00:00')).k, 'open', '리셋(4시) 전엔 아직 그날');
  assert.equal(T.dayStatus(db(), '2026-11-29', new Date('2026-11-30T09:00:00')).k, 'check');
  assert.equal(T.dayStatus(db({'2026-11-29': 'fasting'}), '2026-11-29', new Date('2026-11-30T09:00:00')).k, 'pfast', '먹은 기록이 있으면 부분 단식');
  assert.equal(T.STATUS_WORD.pfast, '부분 단식'); assert.equal(T.STATUS_WORD.fasting, '의도적 단식');
  assert.equal(T.dayStatus(db({'2026-11-29': 'complete'}), '2026-11-29', new Date('2026-11-30T09:00:00')).k, 'done');
  assert.equal(M.scoreTone('o'), 'so'); assert.equal(M.scoreTone('f'), 'sf'); assert.equal(M.scoreTone(40), 's-p-unc');
});

test('5.13.14 바뀐 것만 읽은 서버 기록은 지난 기준 위에 덮고, 안 읽힌 건 그대로(지워진 게 아님)', async () => {
  const {remoteFrom} = await import('../cloud-sync.js');
  const {planSync} = await import('../cloud-model.js');
  const base = {'meals~a': {revision: 1, payload: '{"id":"a"}'}, 'meals~b': {revision: 2, payload: '{"id":"b"}'}};
  const {remote, maxSeen} = remoteFrom(false, base, [{id: 'meals~b', revision: 3, payload: '{"id":"b","x":1}', t: 500}, {id: 'meals~c', revision: 1, payload: null, t: 700}], 100);
  assert.deepEqual(Object.keys(remote).sort(), ['meals~a', 'meals~b', 'meals~c']);
  assert.equal(remote['meals~a'].payload, '{"id":"a"}'); assert.equal(remote['meals~b'].revision, 3); assert.equal(maxSeen, 700);
  // 이 기기가 그대로면 a는 유지(지우지 않음), b는 서버 값
  const local = {'meals~a': '{"id":"a"}', 'meals~b': '{"id":"b"}'};
  const plan = planSync(local, remote, base, {}, {});
  assert.equal(plan.merged['meals~a'], '{"id":"a"}'); assert.equal(plan.merged['meals~b'], '{"id":"b","x":1}');
  assert.equal(plan.writes.length, 0);
  // 전체로 읽으면 기준은 무시
  assert.deepEqual(Object.keys(remoteFrom(true, base, [], 0).remote), []);
});

test('5.13.15 쉬는 중 다음 세트 바꾸기에도 단계(핀 번호)가 늘 보임', () => {
  const src = readFileSync(new URL('../rest-screen.js', import.meta.url), 'utf8');
  assert.match(src, /\['kg', 'lb', 'level'\]\.map\(u => `<button type="button" class="\$\{\(n\.unit \|\| 'kg'\) === u \? 'on' : ''\}" data-rest-unit/); // 2026-12-15 구석 ⚙ 안
});

test('5.13.15 페이스 풀은 양쪽 케이블 기구라도 한쪽씩 선택지가 없음', async () => {
  const R = await import('../rest-screen.js');
  const ft = {sides: ['both', 'single'], load: 'stack', name: 'FT360 Functional Trainer'};
  assert.deepEqual(R.sideModes({name: '페이스 풀', equipment: '케이블'}, ft), []);
  assert.deepEqual(R.sideModes({name: '케이블 로프 푸시다운', equipment: '케이블'}, null), []);
  assert.ok(R.sideModes({name: '덤벨 컬', equipment: '덤벨'}, null).includes('single'));
});

test('5.13.16 단위를 바꾸면 숫자도 그 단위로(kg↔lb↔단계)', async () => {
  const {convertLoad} = await import('../gym-machines.js');
  assert.equal(convertLoad(45, 'kg', 'lb'), 99);
  assert.equal(convertLoad(100, 'lb', 'kg'), 45.5);
  assert.equal(convertLoad(45, 'kg', 'level', {levelFirst: 5, levelStep: 5}), 9);
  assert.equal(convertLoad(6, 'level', 'kg', {levelFirst: 5, levelStep: 5}), 30);
  assert.equal(convertLoad(45, 'kg', 'level', {spec: {levelFirst: 2.3, levelStep: 2.3}}), 20);
  assert.equal(convertLoad('', 'kg', 'level'), '');
});

test('5.13.17 종목 목록: 고른 부위 겹침 개수보다 이 헬스장에서 자주 한 순', () => {
  const src = readFileSync(new URL('../quick-entry.js', import.meta.url), 'utf8');
  assert.match(src, /\(tMatch\(b\)>0\)-\(tMatch\(a\)>0\)\|\|fb\.gym-fa\.gym/);
});



test('5.13.18 기준 운동 이름: 라잉 트라이셉스 익스텐션(번호 그대로, 스컬 크러셔로도 검색)', async () => {
  const {EXERCISE_CATALOG} = await import('../catalog.js');
  const x = EXERCISE_CATALOG.find(e => e.id === 'exercise:스컬 크러셔');
  assert.equal(x.name, '라잉 트라이셉스 익스텐션');
  assert.ok(x.aliases.includes('스컬 크러셔'));
  const {hasExerciseArt} = await import('../exercise-art-ui.js');
  assert.ok(hasExerciseArt('라잉 트라이셉스 익스텐션'));
});

test('5.13.19 자동으로 붙은 일부 기록은 점수를 빼지 않고, 직접 고른 일부만 기록만 뺀다', async () => {
  const T = await import('../diet-trends.js');
  const m = {id: 'a', date: '2026-11-20', name: 'x', calories: 2000, carbs: 250, protein: 125, fat: 55};
  const base = {settings: {calorieGoal: 2000, carbsGoal: 250, proteinGoal: 125, fatGoal: 55}, meals: [m], workouts: [], body: [], dayStates: {'2026-11-20': 'partial'}};
  const now = new Date('2026-11-25T12:00:00');
  assert.equal(T.dayStatus(base, '2026-11-20', now).k, 'done');
  assert.equal(T.dayStatus({...base, settings: {...base.settings, dietMarks: {'2026-11-20': 'partial'}}}, '2026-11-20', now).k, 'partial');
});

test('5.13.19 하루가 끝났고 목표 60% 이상이면 자동으로 하루 완료, 식사 저장으로 일부 기록이 붙지 않음', async () => {
  const T = await import('../diet-trends.js'), D = await import('../domain.js');
  const m = (date, kcal) => ({id: date + kcal, date, name: 'x', calories: kcal, carbs: kcal / 8, protein: kcal / 16, fat: kcal / 36});
  const db = {settings: {calorieGoal: 2000}, meals: [m('2026-11-20', 1800), m('2026-11-21', 600)], workouts: [], body: [], dayStates: {}};
  const now = new Date('2026-11-25T12:00:00');
  assert.equal(T.effectiveDietState(db, '2026-11-20', now), 'complete');
  assert.equal(T.effectiveDietState(db, '2026-11-21', now), '', '60% 미만은 물어볼 때까지 정하지 않음');
  assert.equal(T.effectiveDietState(db, '2026-11-25', now), 'unrecorded');
  assert.deepEqual(D.keepDay({dayStates: {}}, '2026-11-20'), {});
  assert.deepEqual(D.keepDay({dayStates: {'2026-11-20': 'complete'}}, '2026-11-20'), {'2026-11-20': 'complete'});
});

test('5.13.21 메이트 식사 시각은 한국 시각(저장된 UTC를 그대로 자르지 않음)', async () => {
  const S = await import('../mate-share.js');
  const db = {settings: {calorieGoal: 2000}, meals: [{id: 'a', date: '2026-11-30', name: '플라이밀', calories: 173, carbs: 10, protein: 10, fat: 5, loggedAt: '2026-11-30T00:17:00.000Z'}], workouts: [], body: []};
  const m = S.mealSummary(db, '2026-11-30');
  const want = (d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)(new Date('2026-11-30T00:17:00.000Z'));
  assert.equal(m.meals[0].at, want);
  if(new Date().getTimezoneOffset() === -540) assert.equal(m.meals[0].at, '09:17');
});

test('5.13.22 메이트: 내 사진에만 저장 버튼', () => {
  const src = readFileSync(new URL('../mate-ui.js', import.meta.url), 'utf8');
  assert.match(src, /const acts = mine && !start \?[^\n]*data-mate-save=/);
  assert.match(src, /x\.id === d\.mateSave && x\.uid === me\(\)/);
});

test('5.13.24 오늘도 목표 60% 이상이면 점수를 바로(live), 적으면 진행 중', async () => {
  const T = await import('../diet-trends.js');
  const m = kcal => ({id: 'a' + kcal, date: '2026-11-30', name: 'x', calories: kcal, carbs: kcal / 8, protein: kcal / 16, fat: kcal / 36});
  const db = kcal => ({settings: {calorieGoal: 2300}, meals: [m(kcal)], workouts: [], body: [], dayStates: {}});
  const now = new Date('2026-11-30T20:00:00');
  assert.equal(T.dayStatus(db(2213), '2026-11-30', now).k, 'live');
  assert.ok(T.dayStatus(db(2213), '2026-11-30', now).score.total > 0);
  assert.equal(T.dayStatus(db(500), '2026-11-30', now).k, 'open');
});

test('5.13.25 가슴·삼두를 했는데 시작 때 고른 부위(어깨·하체)나 곁들인 몇 세트 때문에 다른 차례를 지우지 않는다', async () => {
  const R = await import('../workout-rotation.js');
  const S = (id, parts) => ({id, parts, items: []});
  const rot = {on: true, mode: 'mix', slots: [S('a', ['가슴', '삼두']), S('b', ['등', '이두']), S('c', ['하체']), S('d', ['어깨', '가슴', '삼두']), S('e', ['등', '이두']), S('f', ['하체', '어깨'])], fixed: {0: 'rest', 3: 'rest'}, off: [], restMust: true, maxRun: 4, addons: [], start: '2026-11-29', startIdx: 0};
  const E = (name, part, n) => ({name, part, sets: Array.from({length: n}, () => ({weight: 20, reps: 10, completed: true}))});
  const w = {id: 'w', date: '2026-11-30', title: '가슴·삼두', targets: ['웨이트', '웨이트:어깨', '웨이트:가슴', '웨이트:팔', '웨이트:하체'], exercises: [E('페이스 풀', '등', 4), E('벤치 프레스', '가슴', 34), E('케이블 푸시다운', '삼두', 10)]};
  const f = R.forecast({settings: {schedule: {rot}}, workouts: [w]}, '2026-12-01', 4);
  const T = d => f[d].rest ? '휴식' : R.slotTitle(f[d].slot);
  assert.equal(T('2026-12-01'), '등·이두');
  assert.equal(T('2026-12-02'), '휴식');
  assert.equal(T('2026-12-03'), '하체');
  assert.equal(T('2026-12-04'), '어깨·가슴·삼두');
});

test('5.13.25 큰 부위로 차례를 맞추고, 팔만·유산소만 한 날은 보너스(차례·연속 일수 안 흔듦), 어깨를 많이 한 날은 어깨·가슴', async () => {
  const R = await import('../workout-rotation.js');
  const S = (id, parts) => ({id, parts, items: []});
  const rot = {on: true, mode: 'mix', slots: [S('a', ['가슴', '삼두']), S('b', ['등', '이두']), S('c', ['하체']), S('d', ['어깨', '가슴', '삼두']), S('e', ['등', '이두']), S('f', ['하체', '어깨'])], fixed: {0: 'rest', 3: 'rest'}, off: [], restMust: true, maxRun: 2, addons: [], start: '2026-11-29', startIdx: 0};
  const E = (name, part, n, kind) => ({name, part, kind, sets: Array.from({length: n}, () => ({weight: 20, reps: 10, completed: true}))});
  const W = (date, ex) => ({id: date, date, targets: ['웨이트'], exercises: ex});
  const T = (ws, from, n) => { const f = R.forecast({settings: {schedule: {rot}}, workouts: ws}, from, n); return Object.keys(f).sort().map(d => f[d].rest ? '휴식' : R.slotTitle(f[d].slot)); };
  const mon = W('2026-11-30', [E('벤치 프레스', '가슴', 20), E('케이블 푸시다운', '삼두', 8)]), tue = W('2026-12-01', [E('랫 풀다운', '등', 20), E('바벨 컬', '이두', 8)]);
  // 수요일(고정 휴식)에 팔만, 또는 유산소만 → 목요일은 그대로 하체(연속 2일 제한에도 안 걸림)
  assert.deepEqual(T([mon, tue], '2026-12-03', 2), ['하체', '어깨·가슴·삼두']);
  assert.deepEqual(T([mon, tue, W('2026-12-02', [E('바벨 컬', '이두', 12), E('케이블 푸시다운', '삼두', 12)])], '2026-12-03', 2), ['하체', '어깨·가슴·삼두']);
  assert.deepEqual(T([mon, tue, W('2026-12-02', [E('러닝머신', '', 1, 'cardio')])], '2026-12-03', 2), ['하체', '어깨·가슴·삼두']);
  // 월요일에 어깨를 가슴만큼 했으면 어깨·가슴·삼두 차례를 한 것 → 남은 가슴·삼두는 뒤에
  const monS = W('2026-11-30', [E('숄더 프레스', '어깨', 15), E('벤치 프레스', '가슴', 15), E('케이블 푸시다운', '삼두', 6)]);
  assert.deepEqual(T([monS], '2026-12-01', 4), ['등·이두', '휴식', '가슴·삼두', '하체']); // 5.13.68: 어제 가슴을 했으면 오늘은 가슴 아닌 차례 먼저
});

test('5.13.25 끝낼 때 시작 때 고른 부위를 실제 세트 부위로 덮어씀', async () => {
  const {finalTargets} = await import('../workout-name.js');
  const S = n => Array.from({length: n}, () => ({weight: 20, reps: 10, completed: true}));
  assert.deepEqual(finalTargets({targets: ['웨이트', '웨이트:어깨', '웨이트:하체', '러닝'], exercises: [{name: '벤치 프레스', part: '가슴', sets: S(5)}, {name: '케이블 푸시다운', part: '삼두', sets: S(3)}]}), ['웨이트', '웨이트:가슴', '웨이트:삼두', '러닝']);
  assert.deepEqual(finalTargets({targets: ['웨이트', '웨이트:등'], exercises: []}), ['웨이트', '웨이트:등']);
});

test('5.13.29 스트레이트 암 풀다운은 케이블(듀얼·단일 스테이션)·랫풀다운 기구로도 고를 수 있다', async () => {
  const {genericMachinesFor} = await import('../machines-catalog.js');
  const ids = genericMachinesFor('exercise:스트레이트 암 풀다운').map(m => m.id);
  for(const id of ['gm:cable-crossover', 'gm:cable-station', 'gm:lat-pulldown', 'gm:pullover']) assert.ok(ids.includes(id), id);
});

test('5.13.29 프론트 로우는 따로 기준 운동, 헬스장 프론트 로우 머신이 그 종목에서 골라진다', async () => {
  const {EXERCISE_CATALOG, resolveExercise} = await import('../catalog.js');
  assert.ok(EXERCISE_CATALOG.some(x => x.id === 'exercise:프론트 로우'));
  assert.equal(resolveExercise('프론트로우')?.id, 'exercise:프론트 로우');
  const M = await import('../machines-catalog.js');
  const shared = {gymMachines: [{id: 'gx:1', modelId: 'bm:newtech-wellness:m-torture:front-row', gymName: 'G', name: '프론트 로우'}]};
  assert.equal(M.brandMachinesAt(shared, 'G', 'exercise:프론트 로우').length, 1);
  assert.equal(M.brandMachinesAt(shared, 'G', 'exercise:체스트 서포티드 T바 로우').length, 0);
  const gym = {gymMachines: [...shared.gymMachines, {id: 'gx:2', modelId: 'bm:newtech-wellness:m-torture:seated-row', gymName: 'G'}]};
  assert.deepEqual(M.brandMachinesAt(gym, 'G', 'exercise:프론트 로우').map(m => m.id), ['bm:newtech-wellness:m-torture:front-row'], '프론트 로우엔 프론트 로우 머신만');
  assert.ok(!M.brandMachinesAt(gym, 'G', 'exercise:시티드 로우 머신').some(m => /front-row/.test(m.id)), '시티드 로우엔 안 섞임');
});

test('5.13.29 예전 프론트 로우 머신 기록을 프론트 로우 종목으로 옮긴다(한 번만, 다른 기록은 그대로)', async () => {
  const {moveFrontRow, FRONT_ROW_ID} = await import('../domain.js');
  const S = [{weight: 40, reps: 10, completed: true}];
  const db = {workouts: [
    {id: 'a', date: '2026-11-23', exercises: [{name: '프론트 로우', exerciseId: 'exercise:체스트 서포티드 T바 로우', machineId: 'bm:newtech-wellness:m-torture:front-row', part: '등', sets: S}, {name: '랫풀다운', exerciseId: 'exercise:랫풀다운', sets: S}]},
    {id: 'b', date: '2026-11-25', exercises: [{name: '체스트 서포티드 T바 로우', exerciseId: 'exercise:체스트 서포티드 T바 로우', machineId: 'gx:kakao:1:bm:newtech-wellness:m-torture:front-row', sets: S}]},
    {id: 'c', date: '2026-11-26', exercises: [{name: '체스트 서포티드 T바 로우', exerciseId: 'exercise:체스트 서포티드 T바 로우', machineId: 'gm:t-bar-row', sets: S}]}]};
  const m = moveFrontRow(db);
  assert.equal(m.workouts[0].exercises[0].exerciseId, FRONT_ROW_ID);
  assert.equal(m.workouts[0].exercises[1].exerciseId, 'exercise:랫풀다운');
  assert.equal(m.workouts[1].exercises[0].name, '프론트 로우');
  assert.equal(m.workouts[2], db.workouts[2], '진짜 T바 로우는 그대로');
  assert.equal(moveFrontRow(m), m, '두 번째는 바뀌는 것 없음');
});

test('5.13.31 머신 공식 이름(한글·영문)으로 찾아도 종목이 나오고, 헬스장 머신은 종목+머신 줄로', async () => {
  const {searchExercises, EXERCISE_CATALOG} = await import('../catalog.js');
  await import('../machines-catalog.js');
  const ids = q => searchExercises(q).map(x => x.id);
  assert.ok(ids('Wide Pulldown Rear').includes('exercise:와이드 풀다운'));
  assert.ok(ids('와이드 풀다운 리어').includes('exercise:와이드 풀다운'));
  assert.ok(ids('Front Row').includes('exercise:프론트 로우'));
  const q = await import('../quick-entry.js');
  const G = '헬스플러스', S = [{weight: 40, reps: 10, completed: true}];
  const db = {settings: {gyms: [G]}, workouts: [{id: 'a', date: '2026-11-27', gymName: G, exercises: [{name: '와이드 풀다운', exerciseId: 'exercise:와이드 풀다운', machineId: 'bm:newtech-wellness:m-torture:wide-pulldown-rear', sets: S}]}], machines: [], meals: [], body: []};
  const shared = {gymMachines: [{id: 'gx:1', modelId: 'bm:newtech-wellness:m-torture:wide-pulldown-rear', gymName: G}]};
  const html = q.quickWorkoutHTML(db, {query: 'wide pulldown', sets: [], targets: [], live: true, workoutId: 'w', exerciseId: '', gymName: G, date: '2026-12-01'}, EXERCISE_CATALOG.map(x => ({...x})), shared, {});
  assert.match(html, /data-q-ex="exercise:와이드 풀다운" data-q-mach="bm:newtech-wellness:m-torture:wide-pulldown-rear"[^>]*>.*?<strong[^>]*>와이드 풀다운<\/strong>/s);
});

test('5.13.31 와이드 풀다운은 따로 기준 운동: 와이드 풀다운 머신은 이 종목에만, 지난 기록도 옮김', async () => {
  const {resolveExercise} = await import('../catalog.js');
  assert.equal(resolveExercise('와이드풀다운')?.id, 'exercise:와이드 풀다운');
  const M = await import('../machines-catalog.js');
  const G = 'G', shared = {gymMachines: ['wide-pulldown-rear', 'wide-pulldown-front', 'seated-row'].map((k, i) => ({id: `gx:${i}`, modelId: `bm:newtech-wellness:m-torture:${k}`, gymName: G}))};
  assert.deepEqual(M.brandMachinesAt(shared, G, 'exercise:와이드 풀다운').map(m => m.id.split(':').pop()), ['wide-pulldown-rear', 'wide-pulldown-front']);
  assert.ok(!M.brandMachinesAt(shared, G, 'exercise:머신 랫풀다운').some(m => /wide-pulldown/.test(m.id)));
  const {moveOwnMachines} = await import('../domain.js');
  const S = [{weight: 40, reps: 10, completed: true}];
  const db = {workouts: [{id: 'a', date: '2026-11-27', exercises: [{name: '와이드 풀다운', exerciseId: 'exercise:머신 랫풀다운', machineId: 'bm:newtech-wellness:m-torture:wide-pulldown-rear', sets: S}, {name: '머신 랫풀다운', exerciseId: 'exercise:머신 랫풀다운', machineId: 'gm:lat-pulldown', sets: S}]}]};
  const m = moveOwnMachines(db);
  assert.equal(m.workouts[0].exercises[0].exerciseId, 'exercise:와이드 풀다운');
  assert.equal(m.workouts[0].exercises[1].exerciseId, 'exercise:머신 랫풀다운');
  assert.ok(M.machineNamesFor('exercise:와이드 풀다운').some(n => /Wide Pulldown Rear/.test(n)));
});

test('5.13.31 두 기기가 같은 내용으로 고치고 시각만 다르면 충돌 없이 서버 값, 내용이 다르면 그대로 충돌', async () => {
  const {planSync} = await import('../cloud-model.js');
  const base = JSON.stringify({id: 'w', exercises: [{name: '프론트 로우', exerciseId: 'exercise:체스트 서포티드 T바 로우'}], updatedAt: '2026-11-29T00:00:00Z'});
  const pc = JSON.stringify({id: 'w', exercises: [{name: '프론트 로우', exerciseId: 'exercise:프론트 로우'}], updatedAt: '2026-12-01T01:19:00Z'});
  const phone = JSON.stringify({updatedAt: '2026-12-01T01:23:00Z', id: 'w', exercises: [{exerciseId: 'exercise:프론트 로우', name: '프론트 로우'}]});
  let p = planSync({'workouts~w': pc}, {'workouts~w': {payload: phone, revision: 8}}, {'workouts~w': {payload: base, revision: 7}});
  assert.equal(p.conflicts.length, 0); assert.equal(p.merged['workouts~w'], phone); assert.equal(p.writes.length, 0);
  const other = JSON.stringify({id: 'w', exercises: [{name: '프론트 로우', exerciseId: 'exercise:프론트 로우', sets: [1]}], updatedAt: 'x'});
  p = planSync({'workouts~w': other}, {'workouts~w': {payload: phone, revision: 8}}, {'workouts~w': {payload: base, revision: 7}});
  assert.equal(p.conflicts.length, 1);
});

test('5.13.32 동기화 확인 상자: 번호 대신 무슨 기록인지·어디서 지웠는지, 버튼 두 개', async () => {
  globalThis.localStorage ??= {getItem: () => null, setItem() {}, removeItem() {}};
  const {conflictBoxHTML} = await import('../cloud-ui.js');
  const meal = JSON.stringify({date: '2026-11-29', name: '꼬기다 스틱 닭가슴살', servingQty: 2, servingUnit: '팩'});
  const h = conflictBoxHTML([{key: 'meals~f7e8', local: meal, remote: null}]);
  assert.match(h, /다른 기기와 다른 기록 1건/); assert.match(h, /11\/29 식사 · 꼬기다 스틱 닭가슴살 2팩/);
  assert.match(h, /다른 기기\(서버\): 지움 · 이 기기: 있음/);
  assert.match(h, /data-cloud-pick="0" data-side="remote">다른 기기\(서버\) 것으로/); assert.match(h, /data-side="local">이 기기 것으로/);
  assert.doesNotMatch(h, /meals~f7e8/);
});

test('5.13.34 유산소·필라테스 등도 그날만 하기/쉬기', async () => {
  const R = await import('../workout-rotation.js');
  const acts = [{id: 'c', kind: '유산소', title: '유산소', mode: 'days', days: [1, 3], rest: [], dates: {'2026-12-02': 'do', '2026-12-07': 'rest'}}];
  const p = R.actPlan({settings: {schedule: {acts}}, workouts: []}, '2026-12-01', 10);
  assert.ok(p['2026-12-02']?.some(a => a.id === 'c'), '화요일에 하기');
  assert.ok(!p['2026-12-07'], '월요일 원래 하는 날인데 쉬기');
  assert.ok(p['2026-12-09']?.some(a => a.id === 'c'), '수요일은 그대로');
});
