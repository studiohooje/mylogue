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
test('반응 목록과 저장 규칙의 키가 같다(다르면 새 반응이 저장되지 않음)', async () => {
  const {readFile} = await import('node:fs/promises'); const {REACTS} = await import('../mate-react.js');
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const keys = [...rules.match(/claps\[request\.auth\.uid\] in \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  assert.deepEqual(keys, REACTS.map(r => r[0]));
  assert.equal(new Set(keys).size, keys.length);
});
