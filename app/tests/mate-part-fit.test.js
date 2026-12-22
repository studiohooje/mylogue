import test from 'node:test';
import assert from 'node:assert/strict';
import {partFit} from '../mate-dash.js';
test('메잇로그 카드 부위 칸: 1~2개 그대로, 3개 작게, 4개부터 두 개+…', () => {
  assert.deepEqual(partFit('등·이두'), {text: '등·이두', cls: ''});
  assert.deepEqual(partFit('휴식'), {text: '휴식', cls: ''});
  assert.deepEqual(partFit('어깨·가슴·삼두'), {text: '어깨·가슴·삼두', cls: 'fit', em: 6.7});
  assert.deepEqual(partFit('어깨·가슴·삼두·복근'), {text: '어깨·가슴…', cls: 'fit', em: 5.35});
  assert.deepEqual(partFit('어깨·가슴·삼두·복근', false), {text: '어깨·가슴·삼두·복근', cls: ''});
});
