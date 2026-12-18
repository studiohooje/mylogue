import test from 'node:test';
import assert from 'node:assert/strict';
import {tlFilter, schedShown, extraRows, dayLog, nextAt, supps, tlCount} from '../extras.js';
import {renderHomeTimeline} from '../timeline-view.js';

// 5.13.45 대표님: 타임라인 필터(기본 운동·식단만), 영양제 묶음, 음주, 비우기(테스터) — 저장은 설정 안
const D = '2026-12-02';
const sp = {items: [{id: 'i1', name: '크레아틴'}, {id: 'i2', name: '베타알라닌'}, {id: 'i3', name: '유산균'}], combos: [{id: 'c2', time: '09:30', items: ['i1', 'i2'], remind: true}, {id: 'c1', time: '07:00', items: ['i3']}]};
test('필터 기본값: 운동·식단만, 일정은 꺼짐(소분류로 켜기)', () => {
  const f = tlFilter({settings: {}});
  assert.equal(f.workout, true); assert.equal(f.meal, true); assert.equal(f.meds, false); assert.equal(f.schedAll, false);
  assert.equal(schedShown({settings: {}}, {kind: 'measure'}), false);
  assert.equal(schedShown({settings: {timelineFilter: {sched: {measure: true}}}}, {kind: 'measure'}), true);
  assert.equal(schedShown({settings: {timelineFilter: {schedAll: true}}}, {kind: 'etc'}), true);
  assert.equal(tlCount({settings: {}}), 2);
});
test('영양제: 켜고 필터도 켜면 얇은 줄, 오늘 안 먹은 건 예정 + 먹었어요, 먹은 건 그대로, 지난날 안 먹은 건 안 보임', () => {
  const db = {settings: {extraTracks: ['meds'], supps: sp, timelineFilter: {meds: true}, [`xlog:${D}`]: {supp: {c1: {at: '07:05', taken: ['i3']}}}}};
  const rows = extraRows(db, D, D);
  assert.equal(rows.length, 2);
  const late = rows.find(r => r.html.includes('크레아틴'));
  assert.match(late.html, /is-plan/); assert.match(late.html, /data-xs-take="c2"/); assert.match(late.html, /plan-badge/); assert.match(late.html, /tl-more/);
  const done = rows.find(r => r.html.includes('유산균')); assert.doesNotMatch(done.html, /data-xs-take/); assert.equal(done.at, `${D}T07:05:00`);
  assert.equal(extraRows(db, D, '2026-12-03').filter(r => r.html.includes('크레아틴')).length, 0, '지난날 안 먹은 묶음은 숨김');
  assert.equal(extraRows({settings: {...db.settings, timelineFilter: {}}}, D, D).length, 0, '필터를 끄면 안 보임');
  assert.equal(extraRows({settings: {...db.settings, extraTracks: []}}, D, D).length, 0, '기록 항목을 끄면 안 보임');
});
test('비우기은 테스터가 아니면 안 보이고, 음주는 줄 하나', () => {
  const db = {settings: {extraTracks: ['drink'], labs: {bowel: true}, timelineFilter: {drink: true, bowel: true}, [`xlog:${D}`]: {drink: [{id: 'd1', time: '20:00', kind: '소주', amount: 4, unit: '잔'}], bowel: [{id: 'b1', time: '15:00', amount: '보통', help: '아니요', notes: []}]}}};
  const rows = extraRows(db, D, D);
  assert.equal(rows.length, 1); assert.match(rows[0].html, /소주 4잔/);
  assert.deepEqual(dayLog(db, D).bowel.map(x => x.time), ['15:00'], '기록 자체는 남아 있음');
});
test('타임라인: 필터로 식단을 끄면 식사 카드가 빠지고, 영양제 줄이 시간 순서로 낌', () => {
  const meal = {id: 'm1', date: D, slot: '아침', name: '오트밀', servingQty: 1, servingUnit: '회', calories: 300, loggedAt: `${D}T08:00:00`};
  const db = {meals: [meal], workouts: [], body: [], settings: {extraTracks: ['meds'], supps: sp, timelineFilter: {meds: true}}};
  const html = renderHomeTimeline(db, D, {today: D});
  assert.ok(html.indexOf('유산균') < html.indexOf('오트밀') && html.indexOf('오트밀') < html.indexOf('크레아틴'));
  assert.match(html, /data-xs-open="filter"/);
  const off = renderHomeTimeline({...db, settings: {...db.settings, timelineFilter: {meds: true, meal: false}}}, D, {today: D});
  assert.doesNotMatch(off, /오트밀/);
});
test('알림 다음 시각: 지났으면 내일', () => {
  const now = new Date(2026, 11, 2, 10, 0, 0);
  assert.equal(new Date(nextAt('09:30', now)).getDate(), 3);
  assert.equal(new Date(nextAt('12:30', now)).getHours(), 12);
  assert.deepEqual(supps({settings: {supps: sp}}).combos.map(c => c.id), ['c1', 'c2'], '시각 순서');
});

// 5.13.46 대표님(김민규 님): 식사 수정에서 고른 이름은 그 식사만
import {mealNames, mealGroups} from '../timeline-view.js';
import {quickMealState, applyQuickMeal} from '../quick-edit.js';
test('식사 이름: 고르면 그 식사만(17시 간식), 안 고르면 그대로', () => {
  const m = (id, t, g) => ({id, date: D, slot: '식사', name: '구운란', servingQty: 1, servingUnit: '회', calories: 75, mealGroupId: g, loggedAt: `${D}T${t}:00`});
  const db = {meals: [m('a', '09:00', 'g1'), m('b', '17:00', 'g2'), m('c', '19:30', 'g3')], foods: [], settings: {}};
  const st = quickMealState(db, D, 'g2'); assert.equal(st.name, '');
  st.name = '간식';
  const next = applyQuickMeal(db, st);
  assert.equal(next.settings.mealNames.g2, '간식');
  const groups = mealGroups(next.meals.filter(x => x.date === D));
  assert.deepEqual([...mealNames(groups, 'slot', next.settings.mealNames).values()], ['아침', '간식', '저녁']);
  assert.deepEqual([...mealNames(groups, 'number', next.settings.mealNames).values()], ['식사1', '간식', '식사3']);
  const back = quickMealState(next, D, 'g2'); assert.equal(back.name, '간식'); back.name = '';
  assert.equal(applyQuickMeal(next, back).settings.mealNames.g2, undefined, '시각대로로 되돌리면 지움');
});

// 5.13.47 대표님(사례 확정): 이름으로 — 양도 보는 자동 이름
import {autoMealNames} from '../timeline-view.js';
const G = (t, kcal) => ({key: t, at: `${D}T${t}:00`, items: [{calories: kcal}]});
const names = (list, goal = 2000) => list.map(g => autoMealNames(list, goal).get(g.key)).join(' · ');
test('자동 식사 이름: 대표님과 정한 사례 그대로', () => {
  assert.equal(names([G('09:00', 371), G('12:00', 808), G('17:00', 75), G('19:30', 990)]), '아침 · 점심 · 간식 · 저녁', '김민규 님');
  assert.equal(names([G('12:00', 700), G('13:00', 120), G('15:00', 150), G('18:00', 800)]), '점심 · 간식 · 간식 · 저녁', '물어보신 1');
  assert.equal(names([G('19:00', 800), G('22:00', 700)]), '저녁 · 야식', '물어보신 2');
  assert.equal(names([G('08:00', 100), G('12:30', 650), G('15:30', 200), G('19:00', 1100), G('23:00', 500)]), '아침 · 점심 · 간식 · 저녁 · 야식', '②');
  assert.equal(names([G('10:00', 150), G('15:00', 900), G('20:00', 350)]), '아침 · 점심 · 저녁', '③ 늦은 점심');
  assert.equal(names([G('12:00', 600), G('18:00', 700), G('20:30', 900)]), '점심 · 저녁 · 저녁 2', '④');
  assert.equal(names([G('07:30', 150), G('11:00', 150), G('14:00', 280), G('18:00', 200), G('21:30', 120)], 1500), '아침 · 간식 · 점심 · 저녁 · 야식', '⑤');
  assert.equal(names([G('07:00', 700), G('11:00', 700), G('15:00', 700), G('19:00', 700)]), '아침 · 점심 · 간식 · 저녁', 'A');
  assert.equal(names([G('07:00', 700), G('10:00', 700), G('13:00', 700), G('16:00', 700), G('19:00', 700)]), '아침 · 아침 2 · 점심 · 간식 · 저녁', 'B');
  assert.equal(names([G('08:00', 700), G('12:00', 700), G('15:00', 700), G('18:00', 700), G('22:00', 700)]), '아침 · 점심 · 간식 · 저녁 · 야식', 'C');
});

// 5.13.48 대표님: 영양제가 시간 순서로 섞여야(식사는 UTC로 저장 → 한국 시각으로 바꿔 비교)
test('영양제 줄은 식사 사이에 한국 시각 순서로 낌(서울 시간대)', () => {
  const kst = iso => new Date(new Date(iso).getTime()).toISOString(); // 저장값은 UTC ISO
  const meal = (id, hm) => ({id, date: D, slot: '식사', name: '식사' + id, servingQty: 1, servingUnit: '회', calories: 400, mealGroupId: 'g' + id, loggedAt: new Date(`${D}T${hm}:00`).toISOString()});
  const db = {meals: [meal('1', '08:00'), meal('2', '12:00'), meal('3', '19:00')], workouts: [], body: [], settings: {extraTracks: ['meds'], supps: {items: [{id: 'a', name: '유산균'}, {id: 'b', name: '마그네슘'}, {id: 'c', name: '오메가3'}]}, timelineFilter: {meds: true}}};
  db.settings.supps.combos = [{id: 'x1', time: '07:00', items: ['a']}, {id: 'x2', time: '10:30', items: ['c']}, {id: 'x3', time: '20:00', items: ['b']}];
  const html = renderHomeTimeline(db, D, {today: D}), pos = s => html.indexOf(s);
  assert.ok(pos('유산균') < pos('식사1') && pos('식사1') < pos('오메가3') && pos('오메가3') < pos('식사2') && pos('식사3') < pos('마그네슘'), html.slice(0, 0));
  void kst;
});

test('2026-12-18 한 끼는 통째로: 예정 음식이 섞인 끼니를 고치면 전부 예정', () => {
  const m = (id, planned) => ({id, date: '2026-12-01', slot: '아침', name: id, servingQty: 1, servingUnit: '회', calories: 100, mealGroupId: 'g9', loggedAt: '2026-12-01T09:00:00', ...(planned ? {planned: true} : {})});
  const db = {meals: [m('주스', true), m('요거트', true), m('베이글', false)], foods: [], settings: {}};
  const next = applyQuickMeal(db, quickMealState(db, '2026-12-01', 'g9'));
  assert.deepEqual(next.meals.map(x => x.planned === true), [true, true, true]);
});
test('2026-12-18 예정 끼니에 음식 추가도 예정', async () => {
  const {quickMealRecords} = await import('../quick-entry.js');
  const rows = quickMealRecords({rows: [{name: '베이글', servingQty: 1, servingUnit: '개', calories: 200}], date: '2026-12-01', time: '09:00', groupId: 'g9', joinPlanned: true});
  assert.equal(rows[0].planned, true);
});
