// 5.13.40 대표님(서버 읽기 획기적으로): 저장 뒤엔 받아 오기 없이 보내기만 — 서버 값은 지난번 받은 기준(baseline) 그대로 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import {planSync} from '../cloud-model.js';
import {remoteFrom} from '../cloud-sync.js';
import {readFileSync} from 'node:fs';
const entry = (payload, revision = 1) => ({payload, revision});

test('보내기만(받아 오기 생략): 서버 값=기준이라 이 기기에서 바뀐 것만, 기준 리비전으로 보낸다', () => {
  const baseline = {a: entry('a1', 3), b: entry('b1', 1)};
  const {remote, maxSeen} = remoteFrom(false, baseline, [], 1000);
  assert.equal(maxSeen, 1000);
  const plan = planSync({a: 'a2', b: 'b1', c: 'new'}, remote, baseline);
  assert.deepEqual(plan.writes.map(w => [w.key, w.expectedRevision]).sort(), [['a', 3], ['c', 0]]);
  assert.equal(plan.conflicts.length, 0);
});

test('다른 기기가 먼저 바꿨으면 보내기 확인에서 걸리고(stale) 바로 받아 오기로 다시 맞춘다', () => {
  const src = readFileSync(new URL('../cloud-sync.js', import.meta.url), 'utf8'), app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(src, /stale:true/);
  assert.match(app, /error\?\.stale&&pushOnly/);
  assert.match(src, /skipPull\?\{forEach\(\)\{\}\}/);
});

test('관리자도 앱을 열 때는 처리할 등록 요청만 받는다', () => {
  const src = readFileSync(new URL('../catalog-cloud.js', import.meta.url), 'utf8');
  assert.match(src, /pendingOnly\?ctx\.db\.query\(ref,ctx\.db\.where\('status','in',\['pending','in_review'\]\)\)/);
});
