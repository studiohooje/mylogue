import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXERCISE_CATALOG} from '../catalog.js';

test('5.18.16 옛 공식 이름(스컬 크러셔)은 별칭이라 종목 카드에 지금 이름(라잉 트라이셉스 익스텐션)', () => {
  const x = EXERCISE_CATALOG.find(c => c.id === 'exercise:스컬 크러셔');
  assert.equal(x.name, '라잉 트라이셉스 익스텐션');
  assert.ok(x.aliases.includes('스컬 크러셔'));
  assert.match(readFileSync(new URL('../quick-entry.js', import.meta.url), 'utf8'), /\(x\.aliases\|\|\[\]\)\.includes\(n\)\?'':n/);
});

test('5.18.16 메이트 운동 끝 카드: 종목별 세트·중량 갱신', async () => {
  globalThis.localStorage ??= {getItem: () => null, setItem() {}, removeItem() {}};
  const {workEndText} = await import('../mate-ui.js');
  const db = {workouts: [
    {date: '2026-12-03', exercises: [{exerciseId: 'a', name: '벤치', sets: [{weight: 60, unit: 'kg', completedAt: '2026-12-03T07:00'}]}]},
    {date: '2026-12-10', exercises: [
    {exerciseId: 'a', name: '벤치', part: '가슴', sets: [{weight: 100, type: '웜업', completedAt: '2026-12-10T07:13'}, {weight: 65, unit: 'kg', completedAt: '2026-12-10T07:20'}]},
    {exerciseId: 'b', name: '푸시다운', part: '삼두', sets: [{weight: 30, completedAt: '2026-12-10T08:24'}, {completedAt: '2026-12-10T06:00'}]}]}]};
  assert.equal(workEndText(db, '2026-12-10', '07:13'), '운동 끝 · 1시간 11분\n가슴·삼두 · 2종목 3세트 · 07:13 – 08:24\n벤치 2세트\n푸시다운 1세트\n중량 갱신 · 벤치 60→65kg');
  assert.equal(workEndText(db, '2026-12-11', '07:13'), '');
});

test('5.18.16 새 최고 ★: 그날 이전 같은 종목·기구·방식의 최고 추정무게를 넘을 때만', async () => {
  const {prCheck} = await import('../pr-mark.js');
  const db = {workouts: [
    {date: '2026-12-01', exercises: [{exerciseId: 'a', machineId: 'm1', sets: [{weight: 60, reps: 10}, {weight: 40, reps: 10, side: 'single'}]}]},
    {date: '2026-12-02', planned: true, exercises: [{exerciseId: 'a', machineId: 'm1', sets: [{weight: 200, reps: 10}]}]}]};
  const pr = prCheck(db, '2026-12-10', {exerciseId: 'a', machineId: 'm1'});
  assert.equal(pr({weight: 62.5, reps: 10}), true);
  assert.equal(pr({weight: 60, reps: 10}), false);
  assert.equal(pr({weight: 42.5, reps: 10, side: 'single'}), true);
  assert.equal(pr({weight: 62.5, reps: 10, completed: false}), false);
  assert.equal(prCheck(db, '2026-12-10', {exerciseId: 'a', machineId: 'm2'})({weight: 100, reps: 10}), false); // 처음 쓰는 기구
});

test('5.18.16 오늘 계획: 누른 게 다음, 한 종목도 다시 고를 수 있고 슈퍼세트는 한 묶음', async () => {
  const {planView, diToggleSS, parsePlanList, planListValue} = await import('../day-plan.js');
  const g = [['a'], ['b'], ['c', 'd'], ['e']].map(ids => ({key: ids[0], ids, names: ids}));
  const s = {exerciseId: 'a', sets: [{exerciseId: 'a'}]};
  let v = planView(s, g);
  assert.equal(v.next, 'b'); assert.deepEqual(v.order.map(x => x.key), ['a', 'b', 'c', 'e']);
  v = planView({...s, planNext: 'c'}, g);
  assert.equal(v.next, 'c'); assert.equal(v.moved, true); assert.deepEqual(v.order.map(x => x.key), ['a', 'c', 'b', 'e']);
  // 한 종목(a)으로 돌아가기: 지금 b를 하는 중 a를 고르면 a가 다음
  v = planView({exerciseId: 'b', sets: [{exerciseId: 'a'}, {exerciseId: 'b'}], planNext: 'a'}, g);
  assert.equal(v.next, 'a'); assert.deepEqual(v.order.map(x => x.key), ['b', 'a', 'c', 'e']);
  assert.deepEqual(diToggleSS([['a'], ['b'], ['c']], 2), [['a'], ['b', 'c']]);
  assert.deepEqual(diToggleSS([['a'], ['b', 'c']], 1), [['a'], ['b'], ['c']]);
  assert.deepEqual(parsePlanList(planListValue(g)), [['a'], ['b'], ['c', 'd'], ['e']]);
});

test('5.18.16 미리 등록한 종목이 그날 계획이 됨(휴식 날이어도)', async () => {
  const {planFor} = await import('../schedule-plan.js');
  const db = {workouts: [], meals: [], body: [], settings: {schedule: {dayItems: {'2026-12-20': [['스쿼트'], ['레그 익스텐션', '라잉 레그 컬']]}}}};
  const p = planFor(db, '2026-12-20');
  assert.equal(p.rest, false); assert.deepEqual(p.items, ['스쿼트', '레그 익스텐션', '라잉 레그 컬']); assert.equal(p.groups.length, 2);
});

test('5.18.16 머신 창 안 추가: 이 종목에 맞는 제조사 모델만, 찾기·이미 있는 것 빼기', async () => {
  const {brandModelsFor} = await import('../machines-catalog.js');
  const all = brandModelsFor({}, 'exercise:케이블 크로스오버', '뉴텍');
  assert.ok(all.length > 0 && all.length <= 20);
  assert.ok(all.every(m => /뉴텍|newtech/i.test(`${m.makerLabel} ${m.manufacturer}`)));
  const skip = brandModelsFor({}, 'exercise:케이블 크로스오버', '뉴텍', new Set([all[0].id]));
  assert.ok(!skip.some(m => m.id === all[0].id));
  assert.equal(brandModelsFor({}, 'exercise:케이블 크로스오버', '없는제조사xyz').length, 0);
});

test('메이트 대시보드: 누른 카드는 제자리, 그 줄 끝 뒤에 자세히(2칸·4칸 자리)', async () => {
  const {mateDashHTML} = await import('../mate-dash.js');
  const m = ['a', 'b', 'c', 'd', 'e'].map(u => ({uid: u, name: u, color: '#fff', share: {}}));
  const h = mateDashHTML(m, {today: '2026-12-10', open: 'b'});
  const order = [...h.matchAll(/data-mate-dopen="(\w)"|md-pan c(\d)/g)].map(x => x[1] || 'p' + x[2]);
  assert.deepEqual(order, ['a', 'b', 'p2', 'c', 'd', 'p4', 'e']);
  assert.match(h, /md-pan c2"><span class="md-nub" style="left:75%/);
  assert.ok(!h.includes('md-open'));
  const last = mateDashHTML(m, {today: '2026-12-10', open: 'e'});
  assert.deepEqual([...last.matchAll(/data-mate-dopen="(\w)"|md-pan c(\d)/g)].map(x => x[1] || 'p' + x[2]), ['a', 'b', 'c', 'd', 'e', 'p2', 'p4']);
});

test("체중 '왜 이럴까' 줄은 열 화면이 있어야 함(빈 창 막기)", () => {
  const src = readFileSync(new URL('../app-pages.js', import.meta.url), 'utf8');
  for (const k of [...src.matchAll(/oneLineHTML\(\{key:'([^']+)'/g)].map(m => m[1])) assert.ok(src.includes(`['${k}',`), k);
});
