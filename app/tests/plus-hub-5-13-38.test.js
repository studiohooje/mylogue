// 5.13.38 대표님(플러스 점검 C): 플러스 모음 칸
import test from 'node:test';
import assert from 'node:assert/strict';
import {plusHubHTML, suggestionResult, mondayOf} from '../plus-hub.js';
test('지난주 제안 결과: 같은 영양소가 줄었으면 줄었다고', () => {
  const r = suggestionResult({wk: '2026-11-23', key: 'carbs', label: '탄수', unit: 'g', food: '고구마', diff: 52}, {m: {key: 'carbs', diff: 31}}, '2026-11-30');
  assert.match(r.text, /고구마 줄이기\) → 탄수 \+52g에서 \+31g로 줄었어요/);
  assert.equal(suggestionResult({wk: '2026-11-30', food: 'x'}, null, '2026-11-30'), null, '같은 주면 아직');
});
test('무료는 미리보기·잠긴 도구에 플러스 표시, 도구는 접힌 채 시작', () => {
  const h = plusHubHTML({db: {}, today: '2026-12-01', plus: false, open: false, can: id => id === 'experiment'});
  assert.match(h, /미리보기/); assert.doesNotMatch(h, /ph-grid/); assert.match(h, /플러스에서 달라지는 것/);
  const o = plusHubHTML({db: {}, today: '2026-12-01', plus: false, open: true, can: id => id === 'experiment'});
  assert.match(o, /ph-t lock[^]*목표 시뮬레이터/); assert.equal(mondayOf('2026-12-03'), '2026-11-30');
});
