// 5.13.38 대표님(플러스 점검 D): AI 입력(말·글) 무료 3 / 플러스 30
import test from 'node:test';
import assert from 'node:assert/strict';
import {limitOf} from '../src/routes.js';
test('LIMIT_PARSE가 있으면 무료·플러스를 나누고, 없으면 예전 DAILY_LIMIT 하나', () => {
  assert.equal(limitOf({LIMIT_PARSE: '3/30', DAILY_LIMIT: '30'}, 'parse', false), 3);
  assert.equal(limitOf({LIMIT_PARSE: '3/30', DAILY_LIMIT: '30'}, 'parse', true), 30);
  assert.equal(limitOf({DAILY_LIMIT: '30'}, 'parse', false), 30);
});
