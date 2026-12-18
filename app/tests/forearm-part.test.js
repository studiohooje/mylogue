import test from 'node:test';
import assert from 'node:assert/strict';
import {armPart, partOf} from '../body-part.js';
import {WEIGHT_PARTS} from '../quick-entry.js';
import {EXERCISE_CATALOG} from '../catalog.js';
test('5.21.4 전완 부위', () => {
  assert.equal(armPart('리스트 컬', ['forearms']), '전완');
  assert.equal(armPart('해머 컬', ['biceps', 'forearms']), '이두');
  assert.equal(partOf({part: '팔', name: '리버스 리스트 컬'}), '전완');
  assert.ok(WEIGHT_PARTS.includes('전완'));
  assert.equal(partOf(EXERCISE_CATALOG.find(x => x.name === '리스트 컬')), '전완');
});
