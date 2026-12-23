// 4.21.0 휴식 화면: 방식 3가지, 다음 세트 준비, 🔥 버튼은 언제나
import test from 'node:test';
import assert from 'node:assert/strict';
import {restScreenHTML, defaultNext, sideOptions, clock, restMode} from '../rest-screen.js';
import {cleanWorkout} from '../domain.js';
import {lastSession} from '../quick-entry.js';
import {EXERCISE_CATALOG} from '../catalog.js';

const sq = EXERCISE_CATALOG.find(x => x.name === '스쿼트');
const base = (mode) => ({settings: {restMode: mode}, workouts: [], machines: []});
const st = {date: '2026-11-24', exerciseId: sq.id, machineId: '', sets: [{exerciseId: sq.id, weight: 70, reps: 8, unit: 'kg', type: '본세트'}], targets: [], queue: [], rest: {at: Date.now(), target: 90}, next: {exerciseId: sq.id, weight: 70, reps: 8, unit: 'kg', kind: 'main', side: 'both', changed: false}, restPanel: 'main'};
const opts = {selected: sq, machine: null, catalog: EXERCISE_CATALOG, recent: [], lastSession, exKeyOf: e => e.exerciseId || e.name};

test('지정해 두고 쉬기: 원형 타이머 + 시간 한 줄(−10초·1분·1분30초·2분·3분·+10초) + 양옆 두 칸', () => {
  const h = restScreenHTML(base('alarm'), st, opts);
  assert.match(h, /id="rt-dial"/); assert.match(h, /data-target="90"/); assert.doesNotMatch(h, /data-rest-set/); assert.match(h, /data-rest-cfg="time"[^>]*>1분30초 ▾/); // 2026-12-15 시간 설정은 '1분30초 ▾' 안
  { const t = restScreenHTML(base('alarm'), {...st, restCfg: 'time'}, opts); assert.match(t, /data-rest-set="120"/); assert.match(t, /data-rest-set="180"/); assert.match(t, /data-rest-mode="off"/); }
  assert.match(h, /data-rest-add="-10">−10초/); assert.match(h, /data-rest-add="10">\+10초/); assert.doesNotMatch(h, /data-rest-add="30"/);
  // 2026-12-15 추천안 v4: 방금 세트는 ✓ 줄(누르면 고치기), 다음 세트 칸은 바로, 버튼 하나 = 완료(기록될 값이 적힘)
  assert.doesNotMatch(h, /class="rt-set/); // 5.21.5 위 세트 줄은 고칠 때만 assert.match(h, /id="rest-w"/); assert.doesNotMatch(h, /rest-w-ok/);
  assert.match(h, /💪<\/span> 2세트 완료<\/b><span id="rest-go-v">70kg × 8회/);
  assert.doesNotMatch(h, /그대로 할게요/); // 따로 버튼 없이 '그대로' 꼬리표로
});
test('시간만 재기: 목표·알림 없음, 휴식 시간 고르기 없음', () => {
  const h = restScreenHTML(base('track'), st, opts);
  assert.match(h, /data-target="0"/); assert.doesNotMatch(h, /data-rest-set/); assert.match(h, /시간만 재는 중/); assert.match(h, /2세트 완료/);
});
test('사용 안 하기: 타이머 없이 다음 세트 준비만, 문구는 바로 다음 운동 고르기', () => {
  const h = restScreenHTML(base('off'), st, opts);
  assert.doesNotMatch(h, /rt-dial/); assert.match(h, /id="rest-w"/); assert.match(h, /2세트 완료/);
  assert.equal(restMode({settings: {}}), 'alarm');
});
test('5.1.0 다음 세트 기본값: 방금 한 세트 그대로, 방금이 웜업이면 일반 세트 갈래(지난 기록의 마지막 일반 세트)', () => {
  const db = {workouts: [{id: 'w1', date: '2026-11-20', exercises: [{exerciseId: sq.id, name: '스쿼트', sets: [{weight: 40, reps: 10, type: '웜업'}, {weight: 80, reps: 8}, {weight: 85, reps: 6}]}]}]};
  const warmDone = {...st, sets: [{exerciseId: st.exerciseId, machineId: st.machineId, weight: 20, reps: 12, unit: 'kg', type: '웜업'}], weight: 0, reps: 10, unit: 'kg'};
  const n = defaultNext(warmDone, {lastSession, db});
  assert.equal(n.weight, 85); assert.equal(n.reps, 6); assert.equal(n.kind, 'main');
  const mainDone = {...st, sets: [{exerciseId: st.exerciseId, machineId: st.machineId, weight: 82.5, reps: 7, unit: 'kg', type: '본세트'}]};
  const m = defaultNext(mainDone, {lastSession, db});
  assert.equal(m.weight, 82.5); assert.equal(m.reps, 7);
  assert.deepEqual(sideOptions(null), []);
  assert.deepEqual(sideOptions({id: 'gm:leg-press-45', baseId: 'gm:leg-press-45', load: 'plate'}), ['both', 'single']);
  assert.equal(clock(95), '1:35');
});
test('세트에 웜업·방식·쉰 시간이 저장된다', () => {
  const w = cleanWorkout({date: '2026-11-24', exercises: [{name: '스쿼트', sets: [{weight: 40, reps: 10, type: '웜업'}, {weight: 80, reps: 8, side: 'single', restSec: 95}]}]});
  const [a, b] = w.exercises[0].sets;
  assert.equal(a.type, '웜업'); assert.equal(b.side, 'single'); assert.equal(b.restSec, 95); assert.equal(a.restSec, undefined);
});

test('입력 방식: 오늘은 실시간, 지난 날짜는 소급이 기본, 고르면 그대로', async () => {
  const {isLive, planTopHTML} = await import('../quick-entry.js');
  const today = (await import('../day-reset.js')).dayOf(); // 5.18.23 앱의 오늘(새벽 4시 전은 어제)
  assert.equal(isLive({date: today}), true); assert.equal(isLive({date: '2020-01-01'}), false);
  assert.equal(isLive({date: today, live: false}), false); assert.equal(isLive({date: '2020-01-01', live: true}), true);
  const h = planTopHTML({workouts: [], settings: {}}, {date: today, sets: [], targets: [], title: ''}, []);
  assert.match(h, /data-q-live="1" aria-pressed="true">지금 하는 중/); assert.match(h, /끝난 운동/);
});

test('한쪽씩 세트 볼륨: 양쪽을 했다고 보고 2배, 이미 한쪽 기준 종목은 두 번 곱하지 않음', async () => {
  const {workoutTotals} = await import('../domain.js');
  const one = workoutTotals(cleanWorkout({date: '2026-11-24', exercises: [{name: '레그 익스텐션', sets: [{weight: 30, reps: 10, side: 'single'}, {weight: 50, reps: 10}]}]}));
  assert.equal(one.volume, 30 * 10 * 2 + 50 * 10); assert.equal(one.reps, 30);
  const bss = workoutTotals(cleanWorkout({date: '2026-11-24', exercises: [{name: '불가리안 스플릿 스쿼트', repBasis: 'per-side', sets: [{weight: 20, reps: 8, side: 'single'}]}]}));
  assert.equal(bss.reps, 16);
});

test('볼륨은 모든 화면에서 같은 규칙(기록 합계 = 종목 성장 = 제조사별)', async () => {
  const {workoutTotals} = await import('../domain.js');
  const {exerciseTrend, machineBreakdown} = await import('../reports.js');
  const d = new Date(); const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const w = cleanWorkout({date: today, exercises: [{name: '덤벨 벤치프레스', exerciseId: 'exercise:덤벨 벤치프레스', weightBasis: 'per-hand', handCount: 2, sets: [{weight: 20, reps: 10}]}, {name: '레그 익스텐션', exerciseId: 'exercise:레그 익스텐션', sets: [{weight: 30, reps: 10, side: 'single'}]}]});
  const db = {workouts: [w]};
  const total = workoutTotals(w).volume;
  const trend = exerciseTrend(db, '덤벨 벤치프레스', 7, new Date(), {exerciseId: 'exercise:덤벨 벤치프레스'})[0].volume + exerciseTrend(db, '레그 익스텐션', 7, new Date(), {exerciseId: 'exercise:레그 익스텐션'})[0].volume;
  const split = machineBreakdown(db, () => true, () => ({key: 'k', label: 'k'}), 7)[0].volume;
  assert.equal(total, 20 * 10 * 2 + 30 * 10 * 2); assert.equal(trend, total); assert.equal(split, total);
});

test('2026-11-28 다음 세트를 바꾸면 바꿈 옆에 초기화, 초기화 값은 방금 한 세트 그대로', () => {
  assert.doesNotMatch(restScreenHTML(base('alarm'), {...st, restPanel: 'weight'}, opts), /rest-reset/);
  const ch = {...st, sets: st.sets.map(x => ({...x, machineId: ''})), next: {...st.next, weight: 90, reps: 5, changed: true}};
  assert.match(restScreenHTML(base('alarm'), ch, opts), /id="rest-reset">방금 세트 값으로 되돌리기/); // 2026-12-15 다음 세트 칸이 쉬는 화면에 바로
  assert.match(restScreenHTML(base('alarm'), {...ch, restPanel: 'weight'}, opts), /id="rest-reset">방금 세트 값으로 되돌리기/);
  const n = defaultNext(ch, {lastSession, db: base('alarm')});
  assert.equal(n.weight, 70); assert.equal(n.reps, 8); assert.equal(n.changed, false);
});

test('5.16.3 실시간 입력: 세트를 시작한 뒤에는 오늘 할 운동을 한 줄로 접고, 바꾸기를 누르면 펼친다', async () => {
  const {planTopHTML} = await import('../quick-entry.js');
  const db = {workouts: [], settings: {}}, s0 = {date: '2020-01-01', live: true, targets: ['웨이트', '웨이트:등'], title: ''};
  const first = planTopHTML(db, {...s0, sets: []}, []);
  assert.match(first, /q-cats/); assert.doesNotMatch(first, /q-plan-fold/);
  const next = planTopHTML(db, {...s0, sets: [{}]}, []);
  assert.match(next, /q-plan-fold/); assert.doesNotMatch(next, /q-cats/); assert.match(next, /<span class="chip active">등<\/span>/); assert.doesNotMatch(next, />웨이트<\/span>/);
  const open = planTopHTML(db, {...s0, sets: [{}], planOpen: true}, []);
  assert.match(open, /q-cats/); assert.match(open, /접기/);
});

test('5.21.5 휴식 멈춤: 멈춤 버튼, 멈추면 data-stop·다시 버튼', () => {
  const h = restScreenHTML(base('alarm'), st, opts);
  assert.match(h, /data-rest-stop[^>]*><span aria-hidden="true">⏹<\/span>휴식 종료/); assert.doesNotMatch(h, /data-stop=/);
  const h2 = restScreenHTML(base('alarm'), {...st, rest: {...st.rest, stop: st.rest.at + 30000}}, opts);
  assert.match(h2, /data-stop="\d+"/); assert.match(h2, /휴식 재개/); assert.match(h2, /<small>멈춤<\/small>/);
});
