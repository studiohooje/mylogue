// 5.20.0 필라이즈 비교 개선: 물·단식 기본 꺼짐, 코치 말투, 저장 직후 단백질 한 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import {homeTracksHTML, fastCardHTML, fastDays, fastGoal} from '../extras.js';
import {toneNote} from '../../ai-worker/src/routes.js';
import {mealSavedLine} from '../motivation.js';

test('물·단식: 기본은 꺼져 있고, 켠 것만 홈 한 줄에 나온다', () => {
  assert.equal(homeTracksHTML({settings: {}}, '2026-12-17', '2026-12-17'), '');
  const w = homeTracksHTML({settings: {extraTracks: ['water'], water: {'2026-12-17': 3}}}, '2026-12-17', '2026-12-17');
  assert.match(w, /<b>3<\/b>/); assert.match(w, /data-xs-water="1"/); assert.doesNotMatch(w, /data-xs-fast/);
  assert.doesNotMatch(w, /fast-card/);
});
test('단식: 버튼 없이 식사 기록으로 — 전날 마지막 식사 → 그날 첫 식사, 계획·빈 날은 빼고', () => {
  const at = (d, hm) => new Date(`${d}T${hm}:00`).toISOString();
  const meals = [
    {date: '2026-12-15', loggedAt: at('2026-12-15', '08:00')}, {date: '2026-12-15', loggedAt: at('2026-12-15', '19:30')},
    {date: '2026-12-16', loggedAt: at('2026-12-16', '11:30')}, {date: '2026-12-16', loggedAt: at('2026-12-16', '20:00')},
    {date: '2026-12-16', loggedAt: at('2026-12-16', '23:00'), planned: true},
    {date: '2026-12-17', loggedAt: at('2026-12-17', '10:00')},
  ];
  const db = {meals, settings: {extraTracks: ['fast'], fastGoal: 16}};
  const days = fastDays(db, '2026-12-17', 3);
  assert.deepEqual(days.map(x => x.date), ['2026-12-15', '2026-12-16', '2026-12-17']);
  assert.equal(days[0].h, null); // 14일 기록 없음
  assert.equal(days[1].h, 16); assert.equal(days[2].h, 14); // 계획 식사 23:00은 빼고 20:00부터
  const html = fastCardHTML(db, '2026-12-17', '2026-12-17');
  assert.equal(homeTracksHTML(db, '2026-12-17', '2026-12-17'), ''); // 물 꺼짐 → 기록 버튼 아래 줄 없음
  assert.match(html, /14시간/); assert.match(html, /20:00→10:00/); assert.match(html, /16h/);
  assert.match(html, /1\/7 · 16h/); assert.doesNotMatch(html, /단식 시작|data-xs-fast[^g]/);
  assert.equal(fastGoal({settings: {fastGoal: 99}}), 16);
});
test('코치 말투: 기본(존댓말·짧게)은 아무것도 덧붙이지 않고, 고른 것만 붙는다', () => {
  assert.equal(toneNote({}), ''); assert.equal(toneNote({tone: {casual: false, long: false}}), '');
  assert.match(toneNote({tone: {casual: true}}), /반말/); assert.match(toneNote({tone: {long: true}}), /자세히/);
  assert.equal(toneNote({tone: {casual: 'yes'}}), ''); // 참/거짓만 받는다
});
test('식사 저장 직후: 단백질 목표가 있으면 남은 양 한 줄', () => {
  const db = {settings: {proteinGoal: 140}, meals: [{date: '2026-12-17', protein: 100}, {date: '2026-12-17', protein: 50, planned: true}], workouts: [], body: []};
  assert.match(mealSavedLine(db, '2026-12-17'), /단백질 40g 남았어요/);
  assert.doesNotMatch(mealSavedLine({...db, settings: {}}, '2026-12-17'), /단백질/);
});
