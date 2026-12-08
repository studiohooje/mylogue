// 5.18.0 필라테스 강사 기능: 계획 = 다음 레슨 노트 미리 채우기, 다음 수업 제안, 말로 남기기, 순서 다듬기, 브리핑 한 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import {demoPilates} from '../coach2-demo.js';
import * as D from '../coach2-data.js';
import * as P from '../pilates-coach.js';

const NOW = new Date('2026-12-08T10:00:00');
const demo = () => demoPilates(NOW);
const solo = d => d.schedules.find(x => x.status === 'planned' && (x.clientIds || []).length === 1 && d.sessions.some(s => s.moves?.length && s.targets.some(t => t.clientId === x.clientIds[0])));

test('계획에 담은 동작이 그날 레슨 노트에 미리 채워진다', () => {
  const d = demo(), x = solo(d);
  const before = D.prefillMoves(d, x);
  assert.notEqual(before.from, '수업 계획');
  const pm = D.prefillMoves(d, {...x, plan: {moves: [{name: '롤업', apparatus: '매트', springs: []}]}});
  assert.equal(pm.from, '수업 계획');
  assert.deepEqual(pm.moves.map(m => m.name), ['롤업']);
  assert.ok(pm.moves.every(m => m.on === true && m.obs === ''));
});

test('다음 수업 제안: 지난 수업을 바탕으로 관찰·목표 표시를 붙이고, 다른 안은 다른 재료에서', () => {
  const d = demo(), x = solo(d), c = d.clients.find(y => y.id === x.clientIds[0]);
  const last = d.sessions.filter(s => s.moves?.length && s.targets.some(t => t.clientId === c.id)).sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`))[0];
  last.moves[0].obs = '어려워함'; last.moves[1].obs = '좋아짐';
  c.goal = '롤업 혼자 하기';
  const s = P.suggestMoves(d, x, 0);
  assert.equal(s.moves.find(m => m.name === last.moves[0].name).why, '한 번 더');
  assert.equal(s.moves.find(m => m.name === last.moves[1].name).why, '좋아짐');
  assert.equal(s.moves.at(-1).why, '목표');
  assert.ok(s.variants > 1);
  assert.notEqual(P.suggestMoves(d, x, 1).from, s.from);
  // 스프링은 앱이 바꾸지 않는다
  assert.equal(D.springText(s.moves[1].springs, '밸런스드 바디'), D.springText(last.moves[1].springs, '밸런스드 바디'));
  // 회원에게 가는 줄에는 이유 표시가 없다
  assert.ok(P.planItemsFromMoves(s.moves, '밸런스드 바디').every(i => !('why' in i) && i.kind === '필라테스'));
});

test('그룹 수업은 회원별 표시를 붙이지 않는다', () => {
  const d = demo(), g = d.schedules.find(x => (x.clientIds || []).length > 2);
  if (!g) return;
  const s = P.suggestMoves(d, g, 0);
  assert.equal(s.group, true);
  assert.ok(s.moves.every(m => !m.why));
});

test('말로 남기기: 달라진 곳만 고치고, 못 알아들은 말은 메모에 그대로', () => {
  const mv = (name, springs) => ({name, apparatus: '리포머', springs, on: true, obs: ''});
  const f = {moves: [mv('풋워크', [{id: 'r', n: 2}, {id: 'b', n: 1}]), mv('쇼트박스', [{id: 'b', n: 1}]), mv('머메이드', [{id: 'b', n: 1}])], memo: '', exceptions: {}, nextFocus: ''};
  const r = P.parseSpoken('풋워크 빨강 셋으로 올렸고 쇼트박스는 어려워했어. 롤업 새로 했고 머메이드는 못 했어. 꼬리뼈 길게 큐에 반응 좋았어. 다음엔 롤업 준비', f, {brand: '밸런스드 바디', names: {k1: '윤서아'}});
  const by = n => r.moves.find(m => m.name === n);
  assert.deepEqual(by('풋워크').springs, [{id: 'r', n: 3}]);
  assert.equal(by('쇼트박스').obs, '어려워함');
  assert.equal(by('머메이드').on, false);
  assert.equal(by('롤업').isNew, true);
  assert.equal(r.memo, '꼬리뼈 길게 큐에 반응 좋았어');
  assert.equal(r.nextFocus, '다음엔 롤업 준비');
  assert.equal(r.n, 6);
  assert.equal(f.moves.length, 3, '원래 목록은 건드리지 않는다(되돌리기)');
  // 줄임말·그라츠(개수)·듀엣 예외
  assert.deepEqual(P.parseSpoken('풋워크 빨2 파1로 했어', {moves: [mv('풋워크', [])]}, {brand: '밸런스드 바디'}).moves[0].springs.sort((a, b) => a.id.localeCompare(b.id)), [{id: 'b', n: 1}, {id: 'r', n: 2}]);
  assert.deepEqual(P.parseSpoken('풋워크 스프링 둘로 내렸어', {moves: [mv('풋워크', [{id: 's', n: 3}])]}, {brand: '그라츠'}).moves[0].springs, [{id: 's', n: 2}]);
  const duet = P.parseSpoken('수빈 님은 러닝 스프링 2로', {moves: [mv('러닝', [{id: 's', n: 3}])], exceptions: {}}, {brand: '그라츠', names: {k2: '장미래', k3: '오수빈'}});
  assert.equal(duet.exceptions.k3, '수빈 님은 러닝 스프링 2로');
  assert.deepEqual(duet.moves[0].springs, [{id: 's', n: 3}]);
  // 아무것도 못 알아들어도 글은 남는다
  assert.equal(P.parseSpoken('오늘 집중이 좋았음', {moves: [], memo: '앞 메모'}, {}).memo, '앞 메모\n오늘 집중이 좋았음');
});

test('순서 다듬기: 칸 안에서만 같은 스프링끼리 붙이고 바꾸는 횟수가 늘지 않는다', () => {
  const mv = (name, r, sec) => ({name, apparatus: '리포머', springs: [{id: 'r', n: r}], on: true, sec});
  const moves = [mv('a', 1, '웜업'), mv('b', 2, '웜업'), mv('c', 1, '웜업'), mv('d', 2, '메인'), mv('e', 1, '메인'), mv('f', 2, '메인'), mv('g', 1, '마무리')];
  const t = P.tidyOrder(moves, '밸런스드 바디');
  assert.deepEqual(t.map(m => m.name), ['a', 'c', 'b', 'd', 'f', 'e', 'g']);
  assert.deepEqual(t.map(m => m.sec), moves.map(m => m.sec), '칸은 섞지 않는다');
  assert.ok(P.springChanges(t, '밸런스드 바디') < P.springChanges(moves, '밸런스드 바디'));
  assert.deepEqual(t.filter(m => m.moved).map(m => m.name), ['c', 'b', 'f', 'e']);
});

test('브리핑: 회원이 운동 공유를 켰고 어제·오늘 혼자 운동했을 때만 한 줄', () => {
  const c = {shared: {scope: {workouts: true}, days: [{date: '2026-12-07', workout: '혼자 운동 · 하체'}, {date: '2026-12-01', workout: '혼자 운동 · 상체'}]}};
  assert.equal(D.selfWorkLine(c, '2026-12-08'), '어제 혼자 운동 · 하체');
  assert.equal(D.selfWorkLine(c, '2026-12-10'), '');
  assert.equal(D.selfWorkLine({shared: {scope: {workouts: false}, days: c.shared.days}}, '2026-12-08'), '');
  const d = demo(), x = solo(d), m = d.clients.find(y => y.id === x.clientIds[0]);
  m.shared = c.shared;
  assert.ok(D.briefOf(d, x, '2026-12-08').some(([k, v]) => k === 'self' && v === '어제 혼자 운동 · 하체'));
});
