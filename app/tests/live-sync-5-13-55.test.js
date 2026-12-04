import test from 'node:test';
import assert from 'node:assert/strict';
import {fromOtherDevice} from '../cloud-sync.js';
import {volTxt, josa} from '../domain.js';

test('실시간 듣기: 이 기기가 보낸 것은 무시, 다른 기기가 바꾼 것만', () => {
  const base = {'workouts:a': {revision: 3}, 'meals:b': {revision: 1}};
  assert.equal(fromOtherDevice([{id: 'workouts:a', revision: 3}], base), false, '방금 내가 보낸 것');
  assert.equal(fromOtherDevice([{id: 'workouts:a', revision: 4}], base), true, '다른 기기가 고침');
  assert.equal(fromOtherDevice([{id: 'meals:new', revision: 1}], base), true, '다른 기기가 새로 만듦');
  assert.equal(fromOtherDevice([], base), false);
});
test('볼륨은 1,000kg 넘으면 톤, 조사는 받침에 맞게', () => {
  assert.equal(volTxt(950), '950kg');
  assert.equal(volTxt(27840), '27.8톤');
  assert.equal(volTxt(1000), '1.0톤');
  assert.equal(josa('닭가슴살', '을', '를'), '닭가슴살을');
  assert.equal(josa('바나나', '을', '를'), '바나나를');
  assert.equal(josa('Hammer', '을', '를'), 'Hammer를');
});
