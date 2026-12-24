import test from 'node:test';
import assert from 'node:assert/strict';
import {miloNote, homeVoice, MILO_KINDS} from '../home-voice.js';

test('6.8.0 마일로가 말한 조언은 홈 한 줄에 다시 나오지 않는다', () => {
  const db = {settings: {proteinGoal: 120}, meals: [{date: '2026-12-23', protein: 40}], body: [], workouts: []};
  const n = miloNote(db, '2026-12-24', new Date('2026-12-24T13:00:00'));
  assert.equal(n.kind, 'protein');
  assert.ok(MILO_KINDS.has(n.kind));
  assert.notEqual(homeVoice(db, '2026-12-24', new Date('2026-12-24T13:00:00'), n.kind).kind, 'protein');
});
