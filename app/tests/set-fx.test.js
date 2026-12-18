import test from 'node:test'; import assert from 'node:assert/strict';
import {tooSoon, SAVE_GAP} from '../set-fx.js';
test('2026-12-18 세트 완료 연달아 눌림 막기', () => {
  assert.equal(tooSoon(0, 5000), false);
  assert.equal(tooSoon(5000, 5000 + SAVE_GAP - 1), true);
  assert.equal(tooSoon(5000, 5000 + SAVE_GAP), false);
});
