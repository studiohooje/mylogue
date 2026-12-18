import test from 'node:test';
import assert from 'node:assert/strict';
import {lastPostLine} from '../mate-cloud.js';
test('5.21.4 마지막 글 한 줄: 사진은 사진, 글은 40자', () => {
  assert.deepEqual(lastPostLine('u', '지윤', 'photo', ''), {uid: 'u', name: '지윤', text: '사진'});
  assert.equal(lastPostLine('u', '지윤', 'text', '  오늘\n하체  끝 ').text, '오늘 하체 끝');
  assert.equal(lastPostLine('u', '지윤', 'text', 'x'.repeat(80)).text.length, 40);
});
