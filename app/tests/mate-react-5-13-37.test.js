import test from 'node:test';
import assert from 'node:assert/strict';
import {reactCounts, nextReact, reactKey} from '../mate-react.js';
test('예전 박수(true)는 👏, 반응별로 세고 많은 순', () => {
  assert.deepEqual(reactCounts({a: true, b: 'up', c: 'up', d: false, e: 'nope'}).map(x => [x.emoji, x.n]), [['👍', 2], ['👏', 1]]);
  assert.equal(reactKey(false), null);
});
test('같은 반응을 다시 누르면 취소, 다른 걸 누르면 바뀜', () => {
  assert.equal(nextReact({me: 'up'}, 'me', 'up'), false);
  assert.equal(nextReact({me: true}, 'me', 'clap'), false);
  assert.equal(nextReact({me: 'up'}, 'me', 'down'), 'down');
  assert.equal(nextReact({}, 'me', 'fire'), 'fire');
});
