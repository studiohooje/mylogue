import test from 'node:test';
import assert from 'node:assert/strict';
import {planOf, lastWeekPlans, savePlans, undoPlans} from '../week-work.js';
import {planFor, eventsOn, addDays} from '../schedule-plan.js';
import {sharedSummary} from '../coach.js';
import {handoverFile, readHandover} from '../coach2-handover.js';
import {miloLine} from '../quick-entry.js';
import * as D from '../coach2-data.js';
import {demoPT} from '../coach2-demo.js';

const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const T = ymd(new Date()), mon = addDays(T, 7 - (new Date(`${T}T12:00:00`).getDay() + 6) % 7);
const ex = (name, note = '', g = '') => ({name, supersetGroup: g, sets: [{weight: 40, reps: 10, completed: true, note}]});
const W = (date, title, exercises) => ({id: date + title, date, title, exercises});

test('한 주 운동: 지난주 운동이 같은 요일 일정과 종목으로 들어간다', () => {
  const tue = addDays(mon, 1), db = {settings: {schedule: {events: [{id: 'r', kind: 'workout', date: addDays(mon, -13), title: '매주', repeat: 'week', parts: []}]}}, meals: [], workouts: [W(addDays(tue, -7), '웨이트(등 이두)', [ex('랫 풀다운', '', 'A'), ex('케이블 컬', '', 'A'), ex('시티드 케이블 로우')])]};
  const d = lastWeekPlans(db, mon, T); assert.deepEqual(Object.keys(d), [tue]);
  assert.deepEqual(d[tue], {title: '등·이두', parts: ['등', '이두'], groups: [['랫 풀다운', '케이블 컬'], ['시티드 케이블 로우']]});
  const n = savePlans(db, d), p = planFor(n, tue);
  assert.equal(p.title, '등·이두'); assert.deepEqual(p.groups, d[tue].groups); // 매주 반복보다 그날 계획이 먼저
  assert.equal(eventsOn(n, tue).filter(e => e.kind === 'workout').length, 2);
  assert.deepEqual(lastWeekPlans(n, mon, T), {}); // 이미 잡은 날은 다시 덮지 않는다
  const again = savePlans(n, {[tue]: planOf([W(tue, '하체', [ex('스쿼트')])])}); assert.equal(planFor(again, tue).title, '하체');
  assert.equal(planFor(savePlans(again, {[tue]: null}), tue).title, '매주');
});
test('코치 공유: 메모·부위별 세트는 따로 켠 때만', () => {
  const db = {settings: {partGoals: {하체: 16}}, body: [], meals: [], workouts: [W(T, '하체', [ex('스쿼트', '무릎 당김')])]};
  const off = sharedSummary(db, {workouts: true}, T); assert.ok(!off.parts && !JSON.stringify(off).includes('무릎'));
  const on = sharedSummary(db, {notes: true}, T); assert.deepEqual(on.days[0].notes, ['스쿼트 · 무릎 당김']); assert.equal(on.days[0].workout, undefined);
  assert.deepEqual(on.parts[0], {p: '하체', n: 1, g: 16});
});
test('인계: 남은 회차·수업이 이어지고 금액·다른 회원·공유 기록은 빠진다', () => {
  const data = demoPT(), c = {...data.clients.find(x => x.id === 'c1'), memo: '비밀 메모', linkId: 'L1', memberUid: 'U1'};
  const f = handoverFile(data, c, ['info', 'injury', 'pass', 'log']), txt = JSON.stringify(f);
  for (const bad of ['price', 'paidAt', '1400000', '비밀 메모', 'memberUid', '"shared"', 'clientId', ...data.clients.filter(x => x.id !== 'c1').map(x => x.name)]) assert.ok(!txt.includes(bad), bad);
  const h = readHandover(txt), p = h.client.passes[0];
  assert.equal(D.passLeft(p), D.passLeft(D.passesOf(c)[0])); assert.equal(p.log.length, D.passesOf(c)[0].log.length);
  assert.equal(h.sessions.length, D.sessionsOf(data, 'c1').length); assert.notEqual(h.client.id, 'c1');
  assert.ok(h.sessions.every(s => s.targets[0].clientId === h.client.id && s.exercises.length));
  assert.ok(!handoverFile(data, c, []).passes);
  assert.throws(() => readHandover('{'), /인계 파일/); assert.throws(() => readHandover('{"type":"x"}'), /인계 파일/);
  const evil = readHandover(JSON.stringify({type: 'mylogue.handover', version: 1, client: {name: 'x'.repeat(99), linked: true, memberUid: 'z', injuries: 'no'}, passes: [null, {id: 'p', total: 1e9, log: [{delta: 'a'}]}], sessions: [{date: 'bad'}, 3]}));
  assert.equal(evil.client.name.length, 30); assert.equal(evil.client.linked, false); assert.equal(evil.client.memberUid, undefined); assert.equal(evil.client.passes[0].total, 1000); assert.equal(evil.sessions.length, 0);
});
test('세트 메모 다시 알려 주기: 바로 지난번 것만, 플러스가 아니어도', () => {
  const E = (note, id = 'exercise:스쿼트') => ({...ex('스쿼트', note), exerciseId: id}), s = {date: T, exerciseId: 'exercise:스쿼트', machineId: '', sets: []};
  const db = ws => ({settings: {}, workouts: ws.map(([d, n]) => W(addDays(T, -d), '하체', n.map(x => E(x))))});
  const h = miloLine(db([[3, ['무릎 <당김>', '무릎 <당김>']], [9, ['옛 메모']]]), s);
  assert.match(h, /지난번 메모 · 무릎 &lt;당김&gt;/); assert.ok(!h.includes('옛 메모')); assert.equal(h.split('당김').length, 2);
  assert.ok(!miloLine(db([[3, ['']], [9, ['옛 메모']]]), s).includes('메모'));
});
test('전수조사: 한 주 운동은 잡아 둔 시각·둘째 일정을 지키고, 되돌리기는 바꾼 날만', () => {
  const d = addDays(T, 1), o = addDays(T, 2), ev = (id, date, x = {}) => ({id, kind: 'workout', date, title: '하체', time: '', repeat: 'none', parts: [], ...x});
  const db = {settings: {schedule: {events: [ev('a', d, {time: '07:00', note: '새벽', remind: 60}), ev('b', d, {time: '19:00'})], dayItems: {}}}, workouts: []};
  const n = savePlans(db, {[d]: {title: '등', parts: ['등'], groups: [['랫풀다운']]}}), es = n.settings.schedule.events;
  assert.equal(es.length, 2); assert.deepEqual([es[0].id, es[0].title, es[0].time, es[0].note, es[0].remind], ['a', '등', '07:00', '새벽', 60]); assert.equal(es[1].time, '19:00');
  const later = {...n, settings: {...n.settings, schedule: {...n.settings.schedule, events: [...es, ev('c', o)]}}}, u = undoPlans(later, db.settings.schedule, [d]);
  assert.deepEqual(u.settings.schedule.events.map(e => [e.id, e.title]).sort(), [['a', '하체'], ['b', '하체'], ['c', '하체']]); assert.ok(!u.settings.schedule.dayItems[d]);
});
test('전수조사: 인계 장부 연결·최신 수업·번호·날짜·그룹 수업·장부 메모', () => {
  const file = x => JSON.stringify({type: 'mylogue.handover', version: 1, client: {name: '가'}, ...x}), S = (id, date = '2026-12-01') => ({id, date, time: '10:00', passId: 'p', status: 'attended', deducted: -1});
  const log = [{id: 'l1', at: '2026-12-01', delta: -1, reason: '출석', sessionId: 's1'}, {id: 'l2', at: '2026-12-02', delta: 1, reason: '고침', refId: 'l1'}, {id: 'l3', at: '2026-11-01', delta: -150, reason: '이전 기록'}];
  const h = readHandover(file({passes: [{id: 'p', total: 160, log}], sessions: [S('s1')]})), data = {clients: [h.client], sessions: h.sessions, schedules: []};
  assert.equal(D.passLeft(h.client.passes[0]), 10); assert.equal(D.passLeft(D.undoClass(data, h.sessions[0].id).clients[0].passes[0]), 10);
  const many = readHandover(file({sessions: Array.from({length: 1200}, (_, i) => S(`s${i}`, i ? '2026-01-01' : '2026-12-20'))})).sessions;
  assert.equal(many.length, 1200); assert.equal(many[0].date, '2026-12-20'); assert.equal(new Set(many.map(s => s.id)).size, 1200);
  assert.throws(() => readHandover(file({sessions: [S('a'), S('a')]})), /번호/); assert.throws(() => readHandover(file({sessions: [S('')]})), /번호/);
  assert.equal(readHandover(file({sessions: [S('a', '2026-13-99'), S('b', ['2026-12-01'])]})).sessions.length, 0);
  const two = {clients: [{id: 'x', name: '가', passes: [{id: 'p', name: '10회', total: 10, log: [{id: 'l', delta: -1, reason: '출석', note: '현금 5만원'}]}]}, {id: 'y', name: '나영'}], schedules: [], sessions: [{id: 's', date: '2026-12-01', time: '10:00', title: '가·나영 듀엣', format: '듀엣', nextFocus: '나영 무릎', memo: '나영 결석', exercises: [], targets: [{clientId: 'x', status: 'attended'}, {clientId: 'y', status: 'attended'}]}]};
  const t = JSON.stringify(handoverFile(two, two.clients[0], ['pass', 'log', 'info'])); assert.ok(!t.includes('나영')); assert.ok(!t.includes('현금'));
  const l = {scope: {workouts: true}, shared: {days: [{date: '2026-12-01', notes: ['허리']}, {date: '"><img>'}], parts: [{p: '등'}]}}, sh = D.sharedOf(l);
  assert.deepEqual(sh.days, [{date: '2026-12-01'}]); assert.deepEqual(sh.parts, []); assert.equal(D.sharedOf({...l, scope: {notes: true}}).days[0].notes.length, 1);
});
test('전수조사: 기본 재료가 먼저 뜨고, 양념은 통째가 아니라 100g', async () => {
  const {readFileSync} = await import('node:fs'), {setFoodRows, searchFoodDB} = await import('../food-db.js'), {perGram} = await import('../tools/fix-container-units.mjs');
  const rows = JSON.parse(readFileSync(new URL('../food-db.json', import.meta.url))).rows; setFoodRows(rows);
  for (const [q, n] of [['버터', '버터'], ['두부', '두부'], ['양파', '양파(생것)'], ['연어', '연어(생것)'], ['고추장', '고추장'], ['올리브오일', '올리브유'], ['김치', '배추김치']]) assert.equal(searchFoodDB(q, {limit: 3})[0].name, n, q);
  assert.equal(rows.filter(perGram).length, 0);
});
test('전수조사: 처음엔 다섯 개만 묻고, 더 맞추기에서 나머지를 한 번씩만', async () => {
  const P = await import('../prefs.js'), walk = st => { const k = []; while (st.step < P.QUESTIONS.length) { k.push(P.QUESTIONS[st.step].key); assert.match(P.onboardingHTML(st), /onb-dots/); P.onboardingMove(st, 1); } return k; };
  const st = P.newOnboarding({settings: {}}), first = walk(st); assert.deepEqual(first, ['inputMode', 'tracks', 'level', 'workoutMode', 'mealMode']);
  assert.match(P.onboardingHTML(st), /onb-more/); P.onboardingMore(st); st.answers.life = 'regular'; const rest = walk(st);
  assert.equal(new Set([...first, ...rest]).size, P.QUESTIONS.length); assert.doesNotMatch(P.onboardingHTML(st), /onb-more/);
  P.onboardingMore(st); P.onboardingMove(st, -1); assert.equal(st.step, P.QUESTIONS.length);
  const e = P.newOnboarding({settings: {}}); P.onboardingPick(e, 'easy'); assert.deepEqual(walk(e), ['inputMode', 'tracks', 'level']);
});
