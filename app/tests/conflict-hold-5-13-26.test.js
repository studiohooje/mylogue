// 5.13.26 충돌이 남은 기기는 30분 동안 자동 동기화(기록 전체 읽기)를 쉰다
import test from 'node:test';
import assert from 'node:assert/strict';

test('충돌 뒤 30분 동안만 자동 동기화를 쉬고, 저장된 충돌을 다시 보여 준다', async () => {
  const mem = new Map();
  globalThis.localStorage = {getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length(){ return mem.size; }};
  const {conflictHold, cloudState} = await import('../cloud-sync.js');
  const {scopedKey} = await import('../storage-scope.js');
  assert.equal(conflictHold(), false, '로그인 전');
  cloudState.user = {uid: 'u1'};
  assert.equal(conflictHold(), false, '충돌 없음');
  const now = Date.now();
  localStorage.setItem(scopedKey('mylogue.cloud.conflicts'), JSON.stringify([{key: 'meals~1'}]));
  localStorage.setItem(scopedKey('mylogue.cloud.conflicts-at'), String(now - 5 * 60e3));
  assert.equal(conflictHold(now), true);
  assert.equal(cloudState.conflicts.length, 1);
  cloudState.conflicts = [];
  assert.equal(conflictHold(now + 26 * 60e3), false, '30분 지나면 다시 시도');
});
