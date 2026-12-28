import test from 'node:test';
import assert from 'node:assert/strict';
import {miloNote, homeVoice, MILO_KINDS, miloMoments, miloMenu} from '../home-voice.js';

test('6.8.0 마일로가 말한 조언은 홈 한 줄에 다시 나오지 않는다', () => {
  const db = {settings: {proteinGoal: 120}, meals: [{date: '2026-12-23', protein: 40}], body: [], workouts: []};
  const n = miloNote(db, '2026-12-24', new Date('2026-12-24T13:00:00'));
  assert.equal(n.kind, 'protein');
  assert.ok(MILO_KINDS.has(n.kind));
  assert.notEqual(homeVoice(db, '2026-12-24', new Date('2026-12-24T13:00:00'), n.kind).kind, 'protein');
});

const T = '2026-12-24', at = (d, h) => new Date(`${d}T${h}:00`), meal = (date, h, name = '연어 포케', x = {}) => ({id: date + h + name, date, name, slot: '식사', mealGroupId: date + h, loggedAt: at(date, h).toISOString(), protein: 20, ...x});
const base = (x = {}) => ({settings: {}, meals: [], body: [], workouts: [], ...x});
const lunches = [meal('2026-12-22', '12:30', '비빔밥'), meal('2026-12-23', '12:40')];

test('6.13.0 끼니때: 챙겨 적던 끼니가 비었을 때만 묻고, 어제 것을 바로 고르게 한다', () => {
  const m = miloMoments(base({meals: lunches}), T, at(T, '12:45'))[0];
  assert.equal(m.id, 'meal-점심'); assert.equal(m.title, '점심 드셨어요?');
  assert.deepEqual(m.acts, [{k: 'again', label: '어제처럼 연어 포케'}, {k: 'meal', label: '다른 걸 먹었어요'}]);
  assert.deepEqual(miloMoments(base({meals: lunches}), T, at(T, '12:10')), []);
  assert.deepEqual(miloMoments(base({meals: [lunches[1]]}), T, at(T, '12:45')), [], '하루만 먹은 끼니는 묻지 않음');
  assert.deepEqual(miloMoments(base({meals: [...lunches, meal(T, '12:20')]}), T, at(T, '12:45')), []);
  assert.deepEqual(miloMoments(base({meals: [...lunches, meal(T, '13:30', '약속', {planned: true})]}), T, at(T, '12:45')), [], '예정이 있으면 묻지 않음');
  assert.deepEqual(miloMoments(base({meals: lunches}), T, at(T, '12:45'), {tracks: ['workout']}), []);
});
test('6.13.0 운동하는 날: 안 했을 때만, 쉬기로 했거나 하는 중이면 말하지 않는다', () => {
  const wd = at(T, '12:00').getDay(), settings = {schedule: {weekPlan: {[wd]: {title: '하체', parts: ['하체']}}}}, now = at(T, '18:00');
  const m = miloMoments(base({settings}), T, now)[0];
  assert.equal(m.title, '오늘은 하체 하는 날이에요.'); assert.deepEqual(m.acts.map(a => a.k), ['workout', 'rest']);
  assert.deepEqual(miloMoments(base({settings}), T, now, {live: true}), []);
  assert.deepEqual(miloMoments(base({settings, workouts: [{id: 'r', date: T, rest: true}]}), T, now), []);
  assert.deepEqual(miloMoments(base({settings}), T, now, {tracks: ['meal']}), []);
  assert.equal(miloMenu(base({settings}), T, now)[0].label, '하체 운동 시작');
});
test('6.13.0 운동을 마치면 90분 안에 칭찬, 단백질 목표가 없으면 양은 말하지 않는다', () => {
  const w = {id: 'w', date: T, finishedAt: at(T, '18:30').toISOString(), exercises: [{name: '스쿼트', part: '하체', sets: Array.from({length: 4}, () => ({weight: 60, reps: 10, completed: true}))}]}, db = base({workouts: [w]});
  assert.equal(miloMoments(db, T, at(T, '19:00'), {left: 60})[0].title, '하체 4세트, 잘 해냈어요! 저녁에 단백질 60g이면 딱 좋아요.');
  assert.equal(miloMoments(db, T, at(T, '19:00'), {left: 110})[0].title, '하체 4세트, 잘 해냈어요! 오늘 단백질은 110g 남았어요.');
  assert.equal(miloMoments(db, T, at(T, '19:00'))[0].title, '하체 4세트, 잘 해냈어요!');
  assert.deepEqual(miloMoments(db, T, at(T, '20:30')), []);
});
test('6.13.0 얼굴을 누르면 다섯 개까지, 고른 기록만', () => {
  const l = miloMenu(base({meals: lunches}), T, at(T, '12:45')).map(a => a.label);
  assert.deepEqual(l, ['운동 시작', '어제 점심 그대로 기록', '말로 기록', '점심 뭐 먹지', '마일로에게 묻기']);
  assert.deepEqual(miloMenu(base(), T, at(T, '08:00')).map(a => a.k), ['body', 'workout', 'voice', 'eat', 'ask']);
  assert.deepEqual(miloMenu(base(), T, at(T, '12:45'), {tracks: ['body']}).map(a => a.k), ['body', 'ask']);
});
