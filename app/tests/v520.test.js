// 5.20.0 필라이즈 비교 개선: 물·단식 기본 꺼짐, 코치 말투, 저장 직후 단백질 한 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import {homeTracksHTML} from '../extras.js';
import {toneNote} from '../../ai-worker/src/routes.js';
import {mealSavedLine} from '../motivation.js';

test('물·단식: 기본은 꺼져 있고, 켠 것만 홈 한 줄에 나온다', () => {
  assert.equal(homeTracksHTML({settings: {}}, '2026-12-17', '2026-12-17'), '');
  const w = homeTracksHTML({settings: {extraTracks: ['water'], water: {'2026-12-17': 3}}}, '2026-12-17', '2026-12-17');
  assert.match(w, /<b>3<\/b>/); assert.match(w, /data-xs-water="1"/); assert.doesNotMatch(w, /data-xs-fast/);
  const f = homeTracksHTML({settings: {extraTracks: ['fast'], fast: {since: new Date(Date.now() - 2.5 * 36e5).toISOString()}}}, '2026-12-17', '2026-12-17');
  assert.match(f, /단식 2시간 30분째/);
  assert.equal(homeTracksHTML({settings: {extraTracks: ['fast']}}, '2026-12-16', '2026-12-17'), ''); // 지난 날엔 단식 단추 없음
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
