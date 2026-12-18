import test from 'node:test';
import assert from 'node:assert/strict';
import {setCompareHTML, lastSessions} from '../quick-entry.js';

const ex = 'exercise:체스트 프레스';
const mk = (d, sets) => ({id: 'w' + d, date: d, exercises: [{exerciseId: ex, sets: sets.map(([w, r]) => ({weight: w, reps: r, unit: 'kg', completed: true}))}]});

test('2026-12-14 세트별 기록표: 줄=오늘+지난 4번(펼치면 전부), 칸=세트, 지금 칸은 입력값, 지난 칸 누르면 입력', () => {
  const db = {workouts: ['2026-12-03','2026-11-29','2026-11-26','2026-11-21','2026-11-18','2026-11-10'].map((d, i) => mk(d, [[60 - i, 15], [60, 15]]))};
  const prev = lastSessions(db, {exerciseId: ex, machineId: '', date: '2026-12-07'}, 60);
  assert.equal(prev.length, 6);
  const act = [{id: 'a', weight: 50, reps: 15, unit: 'kg'}, {id: 'b', weight: 60, reps: 12, unit: 'kg', type: '웜업'}];
  const html = setCompareHTML(prev, act, {editing: true, cmpNow: {weight: 62.5, reps: 8, unit: 'kg'}});
  assert.match(html, /data-q-edit-set="a"[^>]*>50kg<i>×15<\/i>/);
  assert.match(html, /60kg<i>×12<\/i><sup>웜<\/sup>/);
  assert.match(html, /3 지금/); assert.match(html, /id="sc2-now"[^>]*>62\.5kg<i>×8<\/i>/);
  assert.match(html, /12\/3[\s\S]*11\/21/); assert.doesNotMatch(html, /11\/18|11\/10/); // 처음엔 지난 4번
  assert.match(html, /data-q-past="60\|15\|kg"/);
  assert.match(html, /data-q-cmp-all[^>]*>펼치기 · 전체 6번/);
  const open = setCompareHTML(prev, act, {editing: true, cmpAll: true});
  assert.match(open, /11\/10/); assert.match(open, /접기/);
  assert.match(html, /style="--h:0\.80"/); // 가장 무거운 칸이 가장 진함
});

test('쉬는 화면 표: 오늘 칸은 읽기 전용, 지난 칸·펼치기는 쉬는 화면 동작으로', () => {
  const html = setCompareHTML([{date: '2026-12-01', sets: [{weight: 70, reps: 10, unit: 'lb'}, {weight: 3, reps: 12, unit: 'level'}]}], [{id: 'a', weight: 30, reps: 12, unit: 'kg'}], {readOnly: true, cmpCur: 1, cmpNow: {weight: 4, reps: 12, unit: 'level'}, pastAttr: 'data-rest-past', cmpAttr: 'data-rest-cmp'});
  assert.doesNotMatch(html, /data-q-edit-set|data-q-past/);
  assert.match(html, /data-rest-past="70\|10\|lb"[^>]*>(<span[^>]*>)?70lb<i>×10/);
  assert.match(html, />3<i>×12<\/i>/); // 단계는 숫자만
  assert.match(html, /2 지금/);
});

test('지난 기록도 오늘 세트도 없으면 표를 그리지 않음', () => {
  assert.equal(setCompareHTML([], [], {}), '');
});

import {choiceRows} from '../quick-entry.js';
test('합쳐진 중복 머신(옛 ID)은 종목 카드에 한 장만', () => {
  const ex = 'exercise:아이소래터럴 체스트 프레스', w = (id, mid) => ({id, date: '2026-12-0' + id, gymName: 'G', exercises: [{exerciseId: ex, machineId: mid, sets: [{weight: 30, reps: 8}]}]});
  const db = {workouts: [w('1', 'bm:cybex:x'), w('2', 'bm:drax:y')]};
  const rows = choiceRows(db, {gymName: 'G'}, [{id: ex, name: '아이소래터럴 체스트 프레스'}], '', [], {'bm:cybex:x': 'bm:drax:y'});
  assert.deepEqual(rows.map(r => r.mid), ['bm:drax:y']);
});

import {restScreenHTML} from '../rest-screen.js';
test('같은 운동이라도 기구를 바꾸면 세트 번호는 그 기구에서 1부터', () => {
  const ex = 'exercise:아이소래터럴 체스트 프레스', set = (mid, i) => ({id: mid + i, exerciseId: ex, machineId: mid, weight: 40, reps: 8, unit: 'kg', completedAt: '2026-12-07T11:0' + i});
  const sets = [...Array.from({length: 7}, (_, i) => set('bm:drax:bench', i)), ...Array.from({length: 4}, (_, i) => set('bm:newtech:wide', i))];
  const s = {exerciseId: ex, machineId: 'bm:newtech:wide', sets, rest: {at: Date.now(), sec: 90}, next: {exerciseId: ex, machineId: 'bm:newtech:wide', weight: 40, reps: 8, unit: 'kg', kind: 'main'}};
  const html = restScreenHTML({settings: {}, workouts: []}, s, {selected: {id: ex, name: '아이소래터럴 체스트 프레스'}, machine: null, lastSession: () => null, exKeyOf: e => e.exerciseId});
  assert.match(html, /4세트/); assert.match(html, /5세트/); assert.doesNotMatch(html, /1[12]세트/);
});

import {brandMachinesAt} from '../machines-catalog.js';
test('케이블 푸시다운에 이 헬스장 케이블 크로스오버(사이벡스 FT360)도 나옴', () => {
  const shared = {gymMachines: [{gymName: 'G', modelId: 'bm:cybex:ft-360:ft-360-functional-trainer'}, {gymName: 'G', modelId: 'bm:newtech-wellness:cable-motion:multi-pulley'}]};
  const ids = brandMachinesAt(shared, 'G', 'exercise:케이블 푸시다운').map(m => m.id);
  assert.ok(ids.includes('bm:cybex:ft-360:ft-360-functional-trainer'), ids.join());
  assert.ok(ids.includes('bm:newtech-wellness:cable-motion:multi-pulley'));
});

import {sessionRowsHTML} from '../quick-entry.js';
test('이번 운동 목록: 같은 종목이어도 기구가 다르면 따로 줄, 지금 하는 중은 지금 기구에만', () => {
  const ex = 'exercise:아이소래터럴 체스트 프레스', set = mid => ({exerciseId: ex, machineId: mid, weight: 40, reps: 8, unit: 'kg', exercise: {name: '아이소래터럴 체스트 프레스'}});
  const s = {exerciseId: ex, machineId: 'n', sets: [...Array(7)].map(() => set('d')).concat([...Array(4)].map(() => set('n')))};
  const html = sessionRowsHTML(s, id => ({d: {manufacturer: 'DRAX(드랙스)', makerKo: '드랙스'}, n: {manufacturer: '뉴텍(Newtech Wellness)', makerKo: '뉴텍'}})[id]);
  assert.match(html, /드랙스[\s\S]*7세트/); assert.match(html, /뉴텍[\s\S]*4세트/);
  assert.equal((html.match(/지금 하는 중/g) || []).length, 1);
  assert.match(html, /뉴텍[^]*?4세트[^]*?지금 하는 중/);
});

import {variantGroups, variantLabel} from '../muscle-load.js';
test('2026-12-14 바벨 종목은 방식에 "스미스로"(실제로 스미스에서 한 경우), 덤벨·머신엔 없음', () => {
  assert.deepEqual(variantGroups({id: 'exercise:비하인드 넥 프레스'}).map(g => g.dim), ['기구']);
  assert.equal(variantLabel('smith', {id: 'exercise:비하인드 넥 프레스'}), '스미스로');
  assert.ok(!variantGroups({id: 'exercise:덤벨 숄더 프레스'}).some(g => g.dim === '기구'));
  assert.ok(!variantGroups({id: 'exercise:스미스 숄더 프레스'}).some(g => g.dim === '기구'));
});

import {liveHeadHTML, elapsedText} from '../live-session.js';
test('2026-12-14 운동 중 머리글에 몇 분째', () => {
  assert.equal(elapsedText(0), '0분째'); assert.equal(elapsedText(52), '52분째'); assert.equal(elapsedText(60), '1시간째'); assert.equal(elapsedText(83), '1시간 23분째');
  const t = new Date(Date.now() - 52 * 60000).toISOString();
  const html = liveHeadHTML({sets: [{completedAt: t, exercise: {}}]});
  assert.match(html, /부터 · <span class="live-min"[^>]*>5[12]분째<\/span> · 1세트/);
});

import {levelToKg} from '../gym-machines.js';
import {BRAND_MODELS} from '../machine-brands.js';
test('2026-12-14 사이벡스 FT360 핀 단계는 도감 값(1칸 5lb≈2.27kg)으로 환산, 헬스장에 적은 값이 있으면 그게 먼저', () => {
  const m = BRAND_MODELS.find(b => b.id === 'bm:cybex:ft-360:ft-360-functional-trainer');
  assert.deepEqual(levelToKg(m, 8), {kg: 18.16, est: false});
  assert.deepEqual(levelToKg({...m, levelFirst: 5, levelStep: 5}, 8), {kg: 40, est: false});
  assert.deepEqual(levelToKg({}, 8), {kg: 40, est: true});
});

import {variantNow} from '../set-prefill.js';
test('2026-12-14 이미 한 세트를 고치는 중이면 방식은 그 세트 것(editVariant)', () => {
  const s = {exerciseId: 'exercise:비하인드 넥 프레스', machineId: '', variants: {'exercise:비하인드 넥 프레스|': ''}, sets: [], editIndex: 0, editVariant: 'smith'};
  assert.equal(variantNow(s, {}), 'smith');
  assert.equal(variantNow({...s, editIndex: -1}, {}), '');
});

import {learnedStep} from '../machines-catalog.js';
test('2026-12-15 ± 간격은 지난 기록에서 저절로, 기록표 금색은 열마다 최고 하나', () => {
  assert.equal(learnedStep([30, 35, 50], 2.5), 5); assert.equal(learnedStep([30, 32.5, 35, 37.5], 2.5), 2.5);
  assert.equal(learnedStep([60], 2.5), 2.5); assert.equal(learnedStep([20, 24], 1), 2);
  const h = setCompareHTML([{date: '2026-12-08', sets: [{weight: 60, reps: 10}, {weight: 60, reps: 10}]}, {date: '2026-12-01', sets: [{weight: 62.5, reps: 10}, {weight: 55, reps: 12}]}], [], {});
  assert.equal((h.match(/pr-gold/g) || []).length, 2); assert.doesNotMatch(h, /★/);
});

test('2026-12-18 쉬는 화면 표: 오늘 줄 + 지난 2번, 넘치면 펼치기', () => {
  const prev = ['2026-12-15','2026-12-10','2026-12-07','2026-12-04'].map(date => ({date, sets: [{weight: 40, reps: 15}]}));
  const h = setCompareHTML(prev, [{id: 'a', weight: 40, reps: 15, unit: 'kg'}], {readOnly: true, cmpCur: 1, cmpShow: 2, cmpNow: {weight: 50, reps: 15, unit: 'kg'}});
  assert.match(h, /sc2-d t">오늘/);
  assert.match(h, /12\/10/);
  assert.doesNotMatch(h, /12\/7/);
  assert.match(h, /펼치기 · 전체 4번/);
});
