import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {exchangeCustomToken} from '../firebase.mjs';

// 7.0.0 준비: AI 도구는 '초안 전용(bridge)' 로그인만 받고, 예전 계정 전체 권한 연결은 지운다.
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const fake=claims=>async()=>new Response(JSON.stringify({idToken:`${enc({alg:'RS256'})}.${enc(claims)}.sig`,refreshToken:'r'.repeat(30),expiresIn:'3600'}));
test('초안 전용 표만 받는다',async()=>{
  const s=await exchangeCustomToken('a.b.c','u1',{fetcher:fake({user_id:'u1',bridge:true})});
  assert.equal(s.uid,'u1');assert.equal(s.refreshToken.length,30);
  await assert.rejects(exchangeCustomToken('a.b.c','u1',{fetcher:fake({user_id:'u1'})}));
  await assert.rejects(exchangeCustomToken('a.b.c','u1',{fetcher:fake({user_id:'u2',bridge:true})}));
  await assert.rejects(exchangeCustomToken('',  'u1',{fetcher:fake({user_id:'u1',bridge:true})}));
});
test('예전 연결 파일은 지우고 다시 연결하게',async()=>{
  process.env.MYLOGUE_BRIDGE_HOME=mkdtempSync(join(tmpdir(),'mlb-'));
  const {loadPairing,savePairing,storePath}=await import('../store.mjs');
  writeFileSync(storePath(),JSON.stringify({uid:'u1',refreshToken:'old-full-token-123456789'}));
  assert.equal(loadPairing(),null);assert.equal(existsSync(storePath()),false);
  savePairing({uid:'u1',refreshToken:'r'.repeat(30)});assert.equal(loadPairing().scope,'drafts');
});
