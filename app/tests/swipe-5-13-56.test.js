import test from 'node:test';
import assert from 'node:assert/strict';
import {swipeCommit, rubber} from '../swipe-motion.js';

test('옆으로 밀기: 폭의 22% 넘거나 빠르게 튕기면 넘김, 덜 밀면 제자리', () => {
  assert.equal(swipeCommit(-100, 400, 500), true, '100/400 = 25%');
  assert.equal(swipeCommit(-60, 400, 600), false, '느리게 15%');
  assert.equal(swipeCommit(-60, 400, 100), true, '빠르게 튕김');
  assert.equal(swipeCommit(-20, 400, 30), false, '너무 짧음');
});
test('더 갈 곳이 없으면 고무줄처럼 덜 따라옴', () => {
  assert.equal(rubber(90, true), 90);
  assert.equal(rubber(90, false), 30);
});
