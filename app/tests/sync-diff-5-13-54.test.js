import test from 'node:test';
import assert from 'node:assert/strict';
import {exDiffRows} from '../cloud-ui.js';
test('충돌 화면: 운동 안에서 다른 것만 종목별로', () => {
  const S = (w, r, n, side) => Array.from({length: n}, () => ({weight: w, reps: r, unit: 'kg', ...(side ? {side} : {})}));
  const A = [{name: '페이스 풀', exerciseId: 'p', sets: S(40, 15, 4, 'single')}, {name: '케이블 플라이', exerciseId: 'c', machineId: 'gm:chest-press-iso', sets: S(60, 15, 5)}];
  const B = [{...A[0], sets: S(40, 15, 4)}, {...A[1], name: '스탠딩 체스트 플라이 머신', exerciseId: 's'}];
  assert.deepEqual(exDiffRows(A, B).map(r => r.join('|')), ['페이스 풀|4세트 한쪽씩|양쪽 함께', "케이블 플라이|종목 '케이블 플라이'|종목 '스탠딩 체스트 플라이 머신'"]);
  assert.deepEqual(exDiffRows(A, [B[0]]).map(r => r[0] + '|' + r[2]), ['페이스 풀|양쪽 함께', '케이블 플라이|없음']);
});
