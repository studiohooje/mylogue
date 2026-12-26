import test from 'node:test';
import assert from 'node:assert/strict';
import {postKind, passFilter, toggleSel, selLabel} from '../mate-filter.js';

test('글 종류 나누기', () => {
 assert.equal(postKind({kind: 'text', text: '안녕'}), 'talk');
 assert.equal(postKind({kind: 'text', rec: 'w2:abc'}), 'work');
 assert.equal(postKind({kind: 'photo', photoKind: 'scale', rec: '체중 72kg 기록'}), 'body');
 assert.equal(postKind({kind: 'photo', photoKind: 'food', rec: '점심'}), 'meal');
 assert.equal(postKind({kind: 'photo', photoKind: 'food'}), 'meal');
 assert.equal(postKind({kind: 'photo', photoKind: 'work'}), 'work');
 assert.equal(postKind({kind: 'photo', photoKind: 'etc'}), 'etc');
 assert.equal(postKind({kind: 'photo'}), 'etc');
});
test('고르기: 전체에서 하나 누르면 그것만, 다 켜거나 다 끄면 전체', () => {
 const all = ['a', 'b', 'c'];
 assert.deepEqual(toggleSel(null, 'a', all), ['a']);
 assert.deepEqual(toggleSel(['a'], 'b', all), ['a', 'b']);
 assert.equal(toggleSel(['a', 'b'], 'c', all), null);
 assert.equal(toggleSel(['a'], 'a', all), null);
 assert.equal(toggleSel(['a'], '*', all), null);
});
test('거르기와 알약 글자', () => {
 const f = {who: ['u1'], kind: ['meal']};
 assert.equal(passFilter(f, {uid: 'u1', kind: 'photo', photoKind: 'food', rec: '점심'}), true);
 assert.equal(passFilter(f, {uid: 'u2', kind: 'photo', photoKind: 'food', rec: '점심'}), false);
 assert.equal(passFilter(f, {uid: 'u1', kind: 'text'}), false);
 assert.equal(passFilter(null, {uid: 'x', kind: 'text'}), true);
 const n = k => ({a: '나', b: '지훈', c: '서연'}[k]);
 assert.equal(selLabel(null, n), '전체');
 assert.equal(selLabel(['b', 'c'], n), '지훈·서연');
 assert.equal(selLabel(['a', 'b', 'c'], n), '나 외 2');
});
