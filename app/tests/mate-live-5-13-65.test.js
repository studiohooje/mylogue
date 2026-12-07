import test from 'node:test';
import assert from 'node:assert/strict';
import {sharesFor, liveShown, LIVE_STALE_MIN} from '../mate-share.js';

test('운동 중은 운동을 공유한 방에만, 마지막 세트에서 90분 지나면 안 보임', () => {
  const db = {workouts: [], meals: [], body: [], settings: {}}, live = {since: '10:21', at: 1_000_000, gym: '어나더짐'};
  assert.equal(sharesFor(db, '2026-12-07', {work: true}, live).work.live.gym, '어나더짐');
  assert.equal(sharesFor(db, '2026-12-07', {meal: true}, live).work, undefined);
  assert.equal(sharesFor(db, '2026-12-07', {work: true}).work.live, undefined);
  assert.equal(liveShown(live, 1_000_000 + 60 * 60_000), true);
  assert.equal(liveShown(live, 1_000_000 + LIVE_STALE_MIN * 60_000), false);
  assert.equal(liveShown(null), false);
});
