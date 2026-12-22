import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CONSENT_VERSION,REQUIRED_CONSENT} from '../legal.js';

// 7.0.0 준비: 동의 판을 바꾸면 서버 규칙(기록 저장 조건)도 같이 바꿔야 한다 — 하나만 바뀌면 동기화가 막히거나 확인이 빈다.
test('규칙의 동의 판·필수 항목이 앱과 같다',async()=>{
  const rules=await readFile(new URL('../firestore.rules',import.meta.url),'utf8');
  const fn=rules.slice(rules.indexOf('function consented('),rules.indexOf('function bridgeApproved('));
  assert.match(fn,new RegExp(`\\.version == '${CONSENT_VERSION}'`));
  for(const k of REQUIRED_CONSENT)assert.ok(fn.includes(`items.get('${k}', false) == true`),k);
  assert.equal((fn.match(/items\.get\(/g)||[]).length,REQUIRED_CONSENT.length);
});
