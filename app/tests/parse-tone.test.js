import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTone} from '../diet-trends.js';
import {FEATURES} from '../plan.js';
test('점수 색은 Warcraft Logs 구간', () => {
  assert.deepEqual([100, 99, 98, 95, 94, 75, 74, 50, 49, 25, 24, 0].map(parseTone), ['p-art', 'p-ast', 'p-leg', 'p-leg', 'p-epi', 'p-epi', 'p-rar', 'p-rar', 'p-unc', 'p-unc', 'p-com', 'p-com']);
  assert.equal(parseTone(null), '');
});
test('플러스 표시는 무제한·매주 자동, 실제 한도는 서버와 같게', () => {
  const f = id => FEATURES.find(x => x.id === id);
  assert.deepEqual(['ai-photo', 'ai-input', 'ai-recipe', 'ai-review'].map(id => f(id).shown), ['무제한', '무제한', '무제한', '매주 자동']);
  assert.deepEqual(['ai-photo', 'ai-input', 'ai-recipe'].map(id => f(id).plus), [30, 50, 30]);
});
